import type {
  BalanceLedgerEntryDto,
  EducationalTopUpInput,
  LiveSessionDto,
  LiveSessionStateStatus,
  StopSessionResultDto,
  SubmitSessionReviewInput,
  SubmitSessionReviewResult,
} from '../types/session'
import { getAuthToken, requestOpenApi } from './openapiClient'

export const SESSION_POLL_INTERVAL_MS = 3000
export const OCCUPANCY_POLL_INTERVAL_MS = 5000

function readString(value: unknown, fallback = ''): string {
  return typeof value === 'string' && value.trim().length > 0 ? value.trim() : fallback
}

function readNumber(value: unknown, fallback = 0): number {
  const num = Number(value)
  return Number.isFinite(num) ? num : fallback
}

function extractSeatNumberFromName(name: string, fallback = 1): number {
  const match = name.match(/\d+/)
  return match ? Number(match[0]) : fallback
}

const SESSION_STATUS_LOOKUP: Record<string, LiveSessionStateStatus> = {
  ACTIVE: 'ACTIVE',
  RUNNING: 'ACTIVE',
  PAUSED: 'PAUSED',
  PAUSE: 'PAUSED',
  FINISHED: 'FINISHED',
  COMPLETED: 'FINISHED',
  STOPPED: 'FINISHED',
  ENDED: 'FINISHED',
}

export function mapRawSessionToLiveDto(
  raw: Record<string, unknown>,
): LiveSessionDto | null {
  const id = readString(raw.id ?? raw.sessionId)
  if (!id) {
    return null
  }

  const placeObj =
    typeof raw.place === 'object' && raw.place !== null
      ? (raw.place as Record<string, unknown>)
      : null
  const zoneObj =
    placeObj && typeof placeObj.zone === 'object' && placeObj.zone !== null
      ? (placeObj.zone as Record<string, unknown>)
      : null
  const tariffObj =
    typeof raw.tariff === 'object' && raw.tariff !== null
      ? (raw.tariff as Record<string, unknown>)
      : null

  const placeName = readString(
    raw.placeName ?? raw.computerName ?? placeObj?.name,
    'VIP-01',
  )
  const placeNumber = readNumber(
    raw.placeNumber ?? raw.computerNumber ?? placeObj?.number,
    extractSeatNumberFromName(placeName, 1),
  )
  const placeId = readString(
    raw.placeId ?? raw.computerId ?? placeObj?.id,
    `place-${placeNumber}`,
  )
  const zoneName = readString(
    raw.zoneName ?? zoneObj?.name,
    'VIP OLED 240Hz',
  )
  const tariffName = readString(
    raw.tariffName ?? tariffObj?.name,
    'Погодинний тариф',
  )

  const rawStatusUpper = readString(raw.status).toUpperCase()
  const explicitPaused = Boolean(raw.isPaused) || rawStatusUpper === 'PAUSED'
  const explicitFinished =
    raw.isActive === false ||
    Boolean(raw.actualEndTime) ||
    SESSION_STATUS_LOOKUP[rawStatusUpper] === 'FINISHED'

  const status: LiveSessionStateStatus = explicitFinished
    ? 'FINISHED'
    : explicitPaused
      ? 'PAUSED'
      : (SESSION_STATUS_LOOKUP[rawStatusUpper] ?? 'ACTIVE')

  const startTime = readString(raw.startTime, new Date().toISOString())
  const plannedEndTime = readString(raw.plannedEndTime ?? raw.endTime) || undefined
  const actualEndTime = readString(raw.actualEndTime) || undefined
  const pausedAt = readString(raw.pausedAt) || null
  const pausedDurationSec = readNumber(raw.pausedDurationSec, 0)
  const durationMinutes = readNumber(
    raw.durationMinutes ?? raw.elapsedMinutes,
    0,
  )
  const currentCost = readNumber(raw.currentCost ?? raw.totalCost, 0)

  let remainingSeconds = readNumber(raw.remainingSeconds, -1)
  if (remainingSeconds < 0 && typeof raw.remainingMinutes === 'number') {
    remainingSeconds = Math.max(0, Math.round(raw.remainingMinutes * 60))
  }
  if (remainingSeconds < 0 && plannedEndTime) {
    const referenceNowMs =
      status === 'PAUSED' && pausedAt
        ? new Date(pausedAt).getTime()
        : Date.now()
    const diffSec = Math.round(
      (new Date(plannedEndTime).getTime() - referenceNowMs) / 1000,
    )
    remainingSeconds = Math.max(0, diffSec)
  }
  if (remainingSeconds < 0) {
    remainingSeconds = 0
  }

  return {
    id,
    placeId,
    placeNumber,
    placeName,
    zoneName,
    tariffId: readString(raw.tariffId ?? tariffObj?.id) || undefined,
    tariffName,
    hourlyRate:
      typeof raw.hourlyRate === 'number'
        ? raw.hourlyRate
        : typeof tariffObj?.price === 'number'
          ? tariffObj.price
          : undefined,
    startTime,
    plannedEndTime,
    actualEndTime,
    pausedAt,
    pausedDurationSec,
    durationMinutes,
    remainingSeconds,
    currentCost,
    isPaused: status === 'PAUSED',
    status,
    syncedAtMs: Date.now(),
  }
}


export async function fetchMyActiveSession(
  preferredUsername?: string,
): Promise<LiveSessionDto | null> {
  try {
    const raw = await requestOpenApi<Record<string, unknown> | null>(
      '/sessions/my-active',
    )
    if (raw && typeof raw === 'object') {
      const mapped = mapRawSessionToLiveDto(raw)
      if (mapped && mapped.status !== 'FINISHED') {
        return mapped
      }
    }
  } catch (err) {
    if (err instanceof Error && err.message.includes('404')) {
      return null
    }
    if (!getAuthToken()) {
      throw err
    }
  }

  if (preferredUsername) {
    try {
      const activeList =
        await requestOpenApi<Array<Record<string, unknown>>>('/sessions/active')
      if (Array.isArray(activeList)) {
        const matched = activeList.find(
          (s) =>
            readString(s.username).toLowerCase() ===
              preferredUsername.toLowerCase(),
        )
        if (matched) {
          return mapRawSessionToLiveDto(matched)
        }
      }
    } catch {
      return null
    }
  }

  return null
}

export function subscribeToSessionEvents(
  onUpdate: () => void,
): () => void {
  const wsUrl = import.meta.env.VITE_WS_URL as string | undefined
  if (!wsUrl) {
    return () => undefined
  }

  let socket: WebSocket | null = null
  try {
    socket = new WebSocket(wsUrl)
    socket.onmessage = () => {
      onUpdate()
    }
  } catch {
    socket = null
  }

  return () => {
    if (socket && socket.readyState <= WebSocket.OPEN) {
      socket.close()
    }
  }
}


export async function stopClientSession(
  session: LiveSessionDto,
): Promise<StopSessionResultDto> {
  if (session.id.startsWith('preview-')) {
    return {
      sessionId: session.id,
      placeName: session.placeName,
      zoneName: session.zoneName,
      tariffName: session.tariffName,
      status: 'FINISHED',
      totalCost: session.currentCost,
      durationMinutes: Math.max(1, session.durationMinutes),
      actualEndTime: new Date().toISOString(),
      message: 'Сесію завершено. Місце звільнено, кошти списано.',
    }
  }

  const res = await requestOpenApi<Record<string, unknown>>(
    `/sessions/${encodeURIComponent(session.id)}/stop`,
    {
      method: 'POST',
    },
  )

  return {
    sessionId: readString(res.sessionId ?? res.id, session.id),
    placeName: readString(res.placeName ?? res.computerName, session.placeName),
    zoneName: readString(res.zoneName, session.zoneName),
    tariffName: readString(res.tariffName, session.tariffName),
    status: 'FINISHED',
    totalCost: readNumber(res.totalCost ?? res.currentCost, session.currentCost),
    durationMinutes: readNumber(res.durationMinutes, session.durationMinutes),
    actualEndTime: readString(res.actualEndTime, new Date().toISOString()),
    message: readString(
      res.message,
      'Сесію завершено. Місце звільнено, кошти списано.',
    ),
  }
}


export async function submitSessionReview(
  input: SubmitSessionReviewInput,
): Promise<SubmitSessionReviewResult> {
  const cleanComment = input.comment?.trim()
  if (input.sessionId.startsWith('preview-')) {
    return {
      sessionId: input.sessionId,
      rating: input.rating,
      comment: cleanComment,
      message: 'Дякуємо за оцінку візиту!',
    }
  }

  const res = await requestOpenApi<Record<string, unknown>>(
    `/sessions/${encodeURIComponent(input.sessionId)}/review`,
    {
      method: 'POST',
      body: JSON.stringify({
        rating: input.rating,
        ...(cleanComment ? { comment: cleanComment } : {}),
      }),
    },
  )

  return {
    sessionId: readString(res.sessionId, input.sessionId),
    rating: readNumber(res.rating, input.rating),
    comment: readString(res.comment) || cleanComment,
    message: readString(
      res.message,
      'Дякуємо за оцінку візиту!',
    ),
  }
}


export async function topUpClientBalance(
  input: EducationalTopUpInput,
): Promise<{ addedAmount: number; newBalance?: number; message: string }> {
  const res = await requestOpenApi<Record<string, unknown>>('/payments/top-up', {
    method: 'POST',
    body: JSON.stringify({
      amount: input.amount,
    }),
  })

  return {
    addedAmount: readNumber(res.addedAmount ?? res.amount, input.amount),
    newBalance:
      typeof res.newBalance === 'number'
        ? res.newBalance
        : typeof res.balanceAfter === 'number'
          ? res.balanceAfter
          : undefined,
    message: readString(
      res.message,
      `Баланс успішно поповнено на ${input.amount} грн (${input.method}).`,
    ),
  }
}


export async function fetchMyBalanceLedger(): Promise<BalanceLedgerEntryDto[]> {
  const rawList = await requestOpenApi<Array<Record<string, unknown>>>(
    '/payments/transactions/my',
  )
  if (!Array.isArray(rawList)) {
    return []
  }

  return rawList.map((item, idx) => ({
    id: readString(item.id, `ledger-${idx + 1}`),
    amount: readNumber(item.amount, 0),
    balanceBefore:
      typeof item.balanceBefore === 'number' ? item.balanceBefore : undefined,
    balanceAfter:
      typeof item.balanceAfter === 'number' ? item.balanceAfter : undefined,
    description: readString(item.description, 'Операція балансу'),
    method: readString(item.method) || undefined,
    isCashAdmin:
      typeof item.isCashAdmin === 'boolean' ? item.isCashAdmin : undefined,
    createdAt: readString(item.createdAt, new Date().toISOString()),
  }))
}
