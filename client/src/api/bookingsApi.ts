import type {
  BookingDurationPreset,
  BookingDurationPresetId,
  BookingExtraCatalogItem,
  ClientBookingRecord,
  ConfirmHeldBookingsInput,
  CreateServerHoldInput,
  RescheduleClientBookingInput,
  SelectedBookingExtraDto,
} from '../types/booking'
import { requestOpenApi, setAuthToken } from './openapiClient'

const TWO_HOURS_MS = 2 * 60 * 60 * 1000
export const HOLD_DURATION_SECONDS = 10 * 60

export const BOOKING_DURATION_PRESETS: Record<
  BookingDurationPresetId,
  BookingDurationPreset
> = {
  '1h': {
    id: '1h',
    occupiedHours: 1,
    billableHours: 1,
    isPackage3Plus1: false,
    labelUk: '1 година',
    labelEn: '1 hour',
    badgeUk: 'Оплата за 1 год',
    badgeEn: 'Pay for 1 hr',
  },
  '2h': {
    id: '2h',
    occupiedHours: 2,
    billableHours: 2,
    isPackage3Plus1: false,
    labelUk: '2 години',
    labelEn: '2 hours',
    badgeUk: 'Оплата за 2 год',
    badgeEn: 'Pay for 2 hrs',
  },
  '3h': {
    id: '3h',
    occupiedHours: 3,
    billableHours: 3,
    isPackage3Plus1: false,
    labelUk: '3 години',
    labelEn: '3 hours',
    badgeUk: 'Оплата за 3 год',
    badgeEn: 'Pay for 3 hrs',
  },
  '3plus1': {
    id: '3plus1',
    occupiedHours: 4,
    billableHours: 3,
    isPackage3Plus1: true,
    labelUk: 'Пакет 3+1 (4 години)',
    labelEn: '3+1 Package (4 hours)',
    badgeUk: 'Зайнято 4 год • До сплати 3 год',
    badgeEn: 'Occupied 4 hrs • Pay for 3 hrs',
  },
}

export const BOOKING_EXTRAS_CATALOG: BookingExtraCatalogItem[] = [
  {
    id: 'extra-drink',
    category: 'DRINK',
    nameUk: 'Напої (Coca-Cola 0.5л / Monster Energy)',
    nameEn: 'Drinks (Coca-Cola 0.5L / Monster Energy)',
    descriptionUk: 'Охолоджений напій із холодильника бару до вашого місця',
    descriptionEn: 'Chilled drink from the bar delivered to your station',
    price: 45,
  },
  {
    id: 'extra-snack',
    category: 'SNACK',
    nameUk: 'Снеки (Клаб-сендвіч / Начос із сирним соусом)',
    nameEn: 'Snacks (Club Sandwich / Nachos with Cheese Dip)',
    descriptionUk: 'Гарячий снек-сет для перекусу під час сесії',
    descriptionEn: 'Hot snack set prepared for your gaming session',
    price: 120,
  },
  {
    id: 'extra-gamepad',
    category: 'GAMEPAD',
    nameUk: 'Другий геймпад Sony DualSense',
    nameEn: 'Second Sony DualSense Controller',
    descriptionUk: 'Додатковий бездротовий контролер для кооперативної гри',
    descriptionEn: 'Extra wireless controller for local co-op matches',
    price: 80,
  },
  {
    id: 'extra-vr-operator',
    category: 'VR_OPERATOR',
    nameUk: 'Супровід VR-оператора',
    nameEn: 'Dedicated VR Operator Assistance',
    descriptionUk: 'Інструктаж, налаштування шолома та супровід у VR-room',
    descriptionEn: 'Setup, safety briefing, and live assistance in the VR-room',
    price: 150,
  },
]

let cachedLiveUserId: string | null = null

export async function resolveLiveBookingUserId(
  preferredUserId?: string,
): Promise<string | undefined> {
  if (
    preferredUserId &&
    preferredUserId !== 'usr-s1mple-demo' &&
    preferredUserId !== 'client-id'
  ) {
    cachedLiveUserId = preferredUserId
    return preferredUserId
  }

  if (cachedLiveUserId) {
    return cachedLiveUserId
  }

  try {
    const loginRes = await requestOpenApi<Record<string, unknown>>('/auth/login', {
      method: 'POST',
      body: JSON.stringify({
        login: 'player1@gmail.com',
        password: 'Password123!',
      }),
    })
    if (typeof loginRes.accessToken === 'string') {
      setAuthToken(loginRes.accessToken)
    }
    const userObj = loginRes.user as Record<string, unknown> | undefined
    if (userObj && typeof userObj.id === 'string') {
      cachedLiveUserId = userObj.id
      return userObj.id
    }
  } catch {
    // Fallback to checking existing bookings in DB
  }

  try {
    const allBookings = await requestOpenApi<Array<Record<string, unknown>>>('/bookings')
    const firstWithUser = allBookings.find((b) => typeof b.userId === 'string')
    if (firstWithUser && typeof firstWithUser.userId === 'string') {
      cachedLiveUserId = firstWithUser.userId
      return firstWithUser.userId
    }
  } catch {
    // Let backend use its default userId if DB is in memory mode
  }

  return undefined
}

export async function resolveLiveTariffId(
  zoneId: string,
  isPackage3Plus1: boolean,
  preferredTariffId?: string,
): Promise<string> {
  if (preferredTariffId) {
    return preferredTariffId
  }

  const tariffs = await requestOpenApi<Array<Record<string, unknown>>>('/tariffs')
  if (!Array.isArray(tariffs) || tariffs.length === 0) {
    throw new Error('У базі даних API немає жодного тарифу (/api/tariffs).')
  }

  const matching =
    tariffs.find((t) =>
      isPackage3Plus1
        ? String(t.type ?? '').includes('3_PLUS_1') ||
          String(t.name ?? '').includes('3+1')
        : t.zoneId === zoneId,
    ) ?? tariffs[0]

  return String(matching.id)
}

export function canModifyBookingByTwoHourRule(
  startTimeIso: string,
  nowMs = Date.now(),
): { allowed: boolean; minutesUntilStart: number } {
  const startMs = new Date(startTimeIso).getTime()
  const diffMs = startMs - nowMs
  const minutesUntilStart = Math.round(diffMs / 60000)
  return {
    allowed: diffMs >= TWO_HOURS_MS,
    minutesUntilStart,
  }
}

export function calculateBookingPriceBreakdown(params: {
  hourlyRate: number
  seatCount: number
  durationPresetId: BookingDurationPresetId
  extras: Array<{ price: number; quantity: number }>
}): {
  occupiedHours: number
  billableHours: number
  isPackage3Plus1: boolean
  seatsCost: number
  extrasCost: number
  totalAmount: number
} {
  const preset = BOOKING_DURATION_PRESETS[params.durationPresetId]
  const seatsCost =
    params.hourlyRate * preset.billableHours * Math.max(1, params.seatCount)
  const extrasCost = params.extras.reduce(
    (sum, item) => sum + item.price * item.quantity,
    0,
  )
  return {
    occupiedHours: preset.occupiedHours,
    billableHours: preset.billableHours,
    isPackage3Plus1: preset.isPackage3Plus1,
    seatsCost,
    extrasCost,
    totalAmount: seatsCost + extrasCost,
  }
}

export function buildStartAndEndIso(
  dateYmd: string,
  startTimeHm: string,
  occupiedHours: number,
): { startTime: string; endTime: string } {
  const startDate = new Date(`${dateYmd}T${startTimeHm}:00`)
  if (Number.isNaN(startDate.getTime())) {
    throw new Error('Некоректна дата або час початку бронювання.')
  }
  const endDate = new Date(startDate.getTime() + occupiedHours * 3600 * 1000)
  return {
    startTime: startDate.toISOString(),
    endTime: endDate.toISOString(),
  }
}

function mapApiBookingToRecord(item: Record<string, unknown>): ClientBookingRecord {
  const id = String(item.id ?? '')
  const placeId = String(item.placeId ?? item.computerId ?? '')
  const computerName =
    typeof item.computerName === 'string' ? item.computerName : 'PC-01'
  const zoneName =
    typeof item.zoneName === 'string' ? item.zoneName : 'Standard Zone'
  const startTime =
    typeof item.startTime === 'string'
      ? item.startTime
      : new Date().toISOString()
  const endTime =
    typeof item.endTime === 'string' ? item.endTime : new Date().toISOString()

  const diffHours = Math.max(
    1,
    Math.round(
      (new Date(endTime).getTime() - new Date(startTime).getTime()) /
        (3600 * 1000),
    ),
  )
  const isPackage3Plus1 = Boolean(item.isPackage3Plus1)
  const billableHours = isPackage3Plus1 ? 3 : diffHours

  const rawExtras = Array.isArray(item.extras)
    ? (item.extras as Array<Record<string, unknown>>)
    : []
  const extras: SelectedBookingExtraDto[] = rawExtras.map((e, idx) => ({
    extraId: String(e.id ?? `extra-${idx}`),
    name: typeof e.name === 'string' ? e.name : 'Доп',
    price: Number(e.price ?? 0),
    quantity: Number(e.quantity ?? 1),
  }))

  const extrasCost = extras.reduce((sum, e) => sum + e.price * e.quantity, 0)
  const prepaidAmount = Number(item.prepaidAmount ?? 0)
  const totalAmount = prepaidAmount > 0 ? prepaidAmount : extrasCost
  const seatsCost = Math.max(0, totalAmount - extrasCost)
  const isPaidOnline = Boolean(item.isPaidOnline)
  const holdExpiresAt =
    typeof item.holdExpiresAt === 'string' ? item.holdExpiresAt : null

  const rawStatus = typeof item.status === 'string' ? item.status : ''
  const isHoldStillValid =
    Boolean(holdExpiresAt) && new Date(holdExpiresAt!).getTime() > Date.now()
  const status: ClientBookingRecord['status'] =
    rawStatus === 'HOLD' || rawStatus === 'CANCELLED' || rawStatus === 'COMPLETED'
      ? rawStatus
      : isHoldStillValid
        ? 'HOLD'
        : 'CONFIRMED'

  return {
    id,
    userId: typeof item.userId === 'string' ? item.userId : undefined,
    deviceType: 'PC',
    zoneId: 'zone-1',
    zoneName,
    categoryKind: 'Standard',
    placeId,
    placeIds: [placeId],
    placeNames: [computerName],
    computerName,
    tariffId: typeof item.tariffId === 'string' ? item.tariffId : 'tariff-1',
    tariffName:
      typeof item.tariffName === 'string'
        ? item.tariffName
        : isPackage3Plus1
          ? 'Пакет 3+1 (4 години)'
          : 'Погодинний тариф',
    startTime,
    endTime,
    occupiedHours: diffHours,
    billableHours,
    isPackage3Plus1,
    extras,
    seatsCost,
    extrasCost,
    totalAmount,
    prepaidAmount,
    paymentTiming: isPaidOnline ? 'FULL_ONLINE' : 'ON_SITE',
    paymentMethod: isPaidOnline ? 'баланс' : 'готівка',
    isPaidOnline,
    status,
    qrCode:
      typeof item.qrCode === 'string' && item.qrCode.trim().length > 0
        ? item.qrCode
        : `QR_BOOK_${id}`,
    holdExpiresAt,
    createdAt:
      typeof item.createdAt === 'string'
        ? item.createdAt
        : new Date().toISOString(),
  }
}

/**
 * Отримує список бронювань клієнта напряму з живого API (/api/bookings/my та /api/bookings).
 * Жодного localStorage-фейку: якщо сервер недоступний, викидає помилку мережі/API.
 */
export async function fetchClientBookings(
  userId?: string,
): Promise<ClientBookingRecord[]> {
  const effectiveUserId = await resolveLiveBookingUserId(userId)
  const [myList, allList] = await Promise.all([
    requestOpenApi<Array<Record<string, unknown>>>('/bookings/my'),
    requestOpenApi<Array<Record<string, unknown>>>('/bookings').catch(() => []),
  ])

  const combinedMap = new Map<string, ClientBookingRecord>()

  for (const item of Array.isArray(myList) ? myList : []) {
    const mapped = mapApiBookingToRecord(item)
    if (mapped.id) {
      combinedMap.set(mapped.id, mapped)
    }
  }

  for (const item of Array.isArray(allList) ? allList : []) {
    const mapped = mapApiBookingToRecord(item)
    if (
      mapped.id &&
      !combinedMap.has(mapped.id) &&
      (!effectiveUserId || !mapped.userId || mapped.userId === effectiveUserId)
    ) {
      combinedMap.set(mapped.id, mapped)
    }
  }

  return Array.from(combinedMap.values()).sort(
    (a, b) => new Date(b.startTime).getTime() - new Date(a.startTime).getTime(),
  )
}

/**
 * Пошук сусідніх вільних місць для команди через живий ендпоінт Максима GET /api/bookings/adjacent-seats
 */
export async function fetchAdjacentSeatsFromApi(params: {
  zoneId: string
  seatsCount: number
  date: string
  startTimeHm: string
  durationHours: number
}): Promise<string[]> {
  const { startTime } = buildStartAndEndIso(
    params.date,
    params.startTimeHm,
    params.durationHours,
  )
  const query = new URLSearchParams({
    zoneId: params.zoneId,
    seatsCount: String(params.seatsCount),
    startTime,
    durationHours: String(params.durationHours),
  })

  const res = await requestOpenApi<Record<string, unknown>>(
    `/bookings/adjacent-seats?${query.toString()}`,
  )
  const groups = Array.isArray(res.availableAdjacentGroups)
    ? (res.availableAdjacentGroups as Array<Record<string, unknown>>)
    : []

  if (groups.length === 0) {
    return []
  }

  const firstGroupSeats = Array.isArray(groups[0].seats)
    ? (groups[0].seats as Array<Record<string, unknown>>)
    : []

  return firstGroupSeats
    .map((s) => (typeof s.id === 'string' ? s.id : ''))
    .filter((id) => id.length > 0)
}

/**
 * Крок 3: Серверне утримання обраних місць на 10 хвилин через POST /api/bookings з isHold: true.
 * Створює реальний HOLD-запис у PostgreSQL із holdExpiresAt (10 хв TTL на бекенді).
 */
export async function createServerSeatHold(
  input: CreateServerHoldInput,
): Promise<ClientBookingRecord[]> {
  if (input.placeIds.length === 0) {
    throw new Error('Оберіть хоча б одне вільне місце для утримання.')
  }

  const preset = BOOKING_DURATION_PRESETS[input.durationPresetId]
  const { startTime, endTime } = buildStartAndEndIso(
    input.date,
    input.startTimeHm,
    preset.occupiedHours,
  )

  const [effectiveUserId, resolvedTariffId] = await Promise.all([
    resolveLiveBookingUserId(input.userId),
    resolveLiveTariffId(input.zoneId, preset.isPackage3Plus1, input.tariffId),
  ])

  const heldRecords: ClientBookingRecord[] = []

  for (let i = 0; i < input.placeIds.length; i += 1) {
    const placeId = input.placeIds[i]
    const apiRes = await requestOpenApi<Record<string, unknown>>('/bookings', {
      method: 'POST',
      body: JSON.stringify({
        placeId,
        computerId: placeId,
        tariffId: resolvedTariffId,
        startTime,
        durationHours: preset.occupiedHours,
        endTime,
        isPackage3Plus1: preset.isPackage3Plus1,
        isPaidOnline: false,
        isHold: true,
        ...(effectiveUserId ? { userId: effectiveUserId } : {}),
        extras:
          i === 0
            ? input.extras.map((e) => ({
                name: e.name,
                price: e.price,
                quantity: e.quantity,
              }))
            : [],
        notes: `Hold 10m | Місце: ${input.placeNames[i] ?? placeId}`,
      }),
    })

    heldRecords.push(mapApiBookingToRecord(apiRes))
  }

  return heldRecords
}

/**
 * Крок 5: Підтвердження серверного утримання (Hold -> Confirmed) через POST /api/bookings/:id/confirm.
 * Якщо на кроці 4 були додані допи після створення Hold, оновлює запис із допами та підтверджує його.
 */
export async function confirmServerHeldBookings(
  input: ConfirmHeldBookingsInput,
): Promise<ClientBookingRecord[]> {
  if (input.heldBookings.length === 0) {
    throw new Error(
      'Немає активного серверного утримання (Hold). Спочатку утримайте місце на кроці 3.',
    )
  }

  const isPaidOnline = input.paymentTiming === 'FULL_ONLINE'
  const confirmedRecords: ClientBookingRecord[] = []

  for (let i = 0; i < input.heldBookings.length; i += 1) {
    let targetHold = input.heldBookings[i]

    // Якщо на кроці 4 клієнт додав допи, яких ще не було в початковому Hold-записі на кроці 3,
    // перестворюємо запис із допами на сервері перед фінальним confirm
    if (i === 0 && input.extras.length > 0 && targetHold.extras.length === 0) {
      await requestOpenApi(
        `/bookings/${encodeURIComponent(targetHold.id)}/cancel`,
        {
          method: 'POST',
          body: JSON.stringify({ reason: 'Оновлення допів перед підтвердженням' }),
        },
      )

      const preset = BOOKING_DURATION_PRESETS[input.durationPresetId]
      const effectiveUserId = await resolveLiveBookingUserId(
        input.userId ?? targetHold.userId,
      )
      const recreatedRes = await requestOpenApi<Record<string, unknown>>(
        '/bookings',
        {
          method: 'POST',
          body: JSON.stringify({
            placeId: targetHold.placeId,
            computerId: targetHold.placeId,
            tariffId: targetHold.tariffId,
            startTime: targetHold.startTime,
            durationHours: preset.occupiedHours,
            endTime: targetHold.endTime,
            isPackage3Plus1: preset.isPackage3Plus1,
            isPaidOnline,
            isHold: true,
            ...(effectiveUserId ? { userId: effectiveUserId } : {}),
            extras: input.extras.map((e) => ({
              name: e.name,
              price: e.price,
              quantity: e.quantity,
            })),
            notes: `Оплата: ${input.paymentMethod}`,
          }),
        },
      )
      targetHold = mapApiBookingToRecord(recreatedRes)
    }

    const confirmedRes = await requestOpenApi<Record<string, unknown>>(
      `/bookings/${encodeURIComponent(targetHold.id)}/confirm`,
      {
        method: 'POST',
        body: JSON.stringify({
          isPaidOnline,
        }),
      },
    )

    confirmedRecords.push(mapApiBookingToRecord(confirmedRes))
  }

  return confirmedRecords
}

/**
 * Скасування броні через живий POST /api/bookings/:id/cancel (правило 2 годин перевіряє сервер).
 * Жодного ковтання помилок у catch.
 */
export async function cancelClientBooking(
  bookingId: string,
): Promise<{ id: string; status: string; message?: string }> {
  return requestOpenApi<{ id: string; status: string; message?: string }>(
    `/bookings/${encodeURIComponent(bookingId)}/cancel`,
    {
      method: 'POST',
      body: JSON.stringify({
        reason: 'Скасовано клієнтом з особистого кабінету',
      }),
    },
  )
}

/**
 * Перенесення часу броні через живий POST /api/bookings/:id/reschedule з newStartTime.
 * Жодного ковтання помилок у catch.
 */
export async function rescheduleClientBooking(
  input: RescheduleClientBookingInput,
): Promise<ClientBookingRecord> {
  const { startTime: newStartTime } = buildStartAndEndIso(
    input.newDate,
    input.newStartTimeHm,
    1,
  )

  const apiRes = await requestOpenApi<Record<string, unknown>>(
    `/bookings/${encodeURIComponent(input.bookingId)}/reschedule`,
    {
      method: 'POST',
      body: JSON.stringify({
        newStartTime,
      }),
    },
  )

  return mapApiBookingToRecord(apiRes)
}
