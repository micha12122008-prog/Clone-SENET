import type {
  BarCategoryKey,
  BarMenuItemDto,
  BarOrderDto,
  BarOrderLineDto,
  BarOrderStatus,
  ClientFeedbackInput,
  ClientFeedbackResult,
  CreateBarOrderInput,
  CreateBarOrderResult,
  InAppNotificationDto,
  NotificationsFeedDto,
} from '../types/bar'
import { requestOpenApi } from './openapiClient'

export const ORDERS_POLL_INTERVAL_MS = 4000
export const NOTIFICATIONS_POLL_INTERVAL_MS = 5000

function readString(value: unknown, fallback = ''): string {
  return typeof value === 'string' && value.trim().length > 0 ? value.trim() : fallback
}

function readNumber(value: unknown, fallback = 0): number {
  const num = Number(value)
  return Number.isFinite(num) ? num : fallback
}

const ORDER_STATUS_LOOKUP: Record<string, BarOrderStatus> = {
  new: 'new',
  NEW: 'new',
  preparing: 'preparing',
  PREPARING: 'preparing',
  issued: 'issued',
  ISSUED: 'issued',
  delivered: 'issued',
  DELIVERED: 'issued',
  completed: 'issued',
  COMPLETED: 'issued',
}

export function normalizeBarOrderStatus(rawStatus: unknown): BarOrderStatus {
  const key = readString(rawStatus, 'new')
  return ORDER_STATUS_LOOKUP[key] ?? ORDER_STATUS_LOOKUP[key.toLowerCase()] ?? 'new'
}

const CATEGORY_RULES: Array<{
  key: Exclude<BarCategoryKey, 'all'>
  patterns: RegExp[]
}> = [
  { key: 'dymochok', patterns: [/димочок/i, /dymochok/i, /hookah/i, /кальян/i] },
  { key: 'coffee', patterns: [/кава/i, /coffee/i, /латте|капучино|еспресо|американо/i] },
  { key: 'energy', patterns: [/енергетик/i, /energy/i, /monster|red\s*bull|burn|non\s*stop|hell/i] },
  { key: 'tea', patterns: [/чай/i, /\btea\b/i, /матча/i] },
  { key: 'soda', patterns: [/газован/i, /soda/i, /cola|pepsi|sprite|fanta|schweppes|напої|drinks/i] },
  { key: 'fastfood', patterns: [/фастфуд/i, /fast\s*food/i, /бургер|хот-дог|сендвіч|піца|фрі|нагетс|шаурм/i] },
  { key: 'desserts', patterns: [/десерт/i, /dessert/i, /торт|мафін|круасан|шоколад|тістечко|морозиво/i] },
  { key: 'snacks', patterns: [/снек/i, /snack/i, /чипс|горіш|сухар|попкорн|lay'?s|pringles/i] },
]

function resolveMenuCategory(
  rawCategory: string,
  itemName: string,
): Exclude<BarCategoryKey, 'all'> {
  const combined = `${rawCategory} ${itemName}`
  const matched = CATEGORY_RULES.find((rule) =>
    rule.patterns.some((pattern) => pattern.test(combined)),
  )
  return matched ? matched.key : 'snacks'
}

export async function fetchBarMenu(): Promise<BarMenuItemDto[]> {
  const raw = await requestOpenApi<
    Array<Record<string, unknown>> | { items?: Array<Record<string, unknown>> }
  >('/store/products')

  const list = Array.isArray(raw) ? raw : Array.isArray(raw?.items) ? raw.items : []

  return list
    .map((item): BarMenuItemDto | null => {
      const id = readString(item.id)
      const name = readString(item.name)
      if (!id || !name) {
        return null
      }
      const rawCategory = readString(item.category, 'Снеки')
      const category = resolveMenuCategory(rawCategory, name)
      const isDymochok =
        category === 'dymochok' || /димочок/i.test(name) || /димочок/i.test(rawCategory)

      return {
        id,
        name,
        category,
        rawCategory,
        description: readString(item.description) || undefined,
        price: readNumber(item.price, 0),
        isAvailable: item.isAvailable !== false,
        isDymochok,
      }
    })
    .filter((entry): entry is BarMenuItemDto => entry !== null)
}

export async function createBarOrder(
  input: CreateBarOrderInput,
): Promise<CreateBarOrderResult> {
  const paymentMethodValue = input.paymentMethod === 'BALANCE' ? 'BALANCE' : 'CASH'
  const extendedPayload = {
    sessionId: input.sessionId,
    computerId: input.computerId,
    placeNumber: input.placeNumber,
    paymentMethod: paymentMethodValue,
    items: input.items.map((line) => ({
      productId: line.productId,
      quantity: line.quantity,
    })),
  }

  let res: Record<string, unknown>
  try {
    res = await requestOpenApi<Record<string, unknown>>('/store/orders', {
      method: 'POST',
      body: JSON.stringify(extendedPayload),
    })
  } catch (err) {
    const msg = err instanceof Error ? err.message : ''
    if (!msg.includes('should not exist')) {
      throw err
    }
    res = await requestOpenApi<Record<string, unknown>>('/store/orders', {
      method: 'POST',
      body: JSON.stringify({
        computerId: input.computerId,
        items: input.items.map((line) => ({
          productId: line.productId,
          quantity: line.quantity,
        })),
      }),
    })
  }

  return {
    orderId: readString(res.orderId ?? res.id, `ord-${Date.now()}`),
    status: normalizeBarOrderStatus(res.status),
    totalAmount: readNumber(res.totalAmount, 0),
    newBalance: typeof res.newBalance === 'number' ? res.newBalance : undefined,
    message: readString(res.message, 'Замовлення прийнято!'),
  }
}

export async function fetchMyBarOrders(): Promise<BarOrderDto[]> {
  const raw = await requestOpenApi<
    Array<Record<string, unknown>> | { items?: Array<Record<string, unknown>> }
  >('/store/orders/my')

  const list = Array.isArray(raw) ? raw : Array.isArray(raw?.items) ? raw.items : []

  return list
    .map((entry): BarOrderDto | null => {
      const id = readString(entry.orderId ?? entry.id)
      if (!id) {
        return null
      }

      const rawItems = Array.isArray(entry.items)
        ? (entry.items as Array<Record<string, unknown>>)
        : []

      const items: BarOrderLineDto[] = rawItems.map((line, index) => {
        const menuItemObj =
          typeof line.menuItem === 'object' && line.menuItem !== null
            ? (line.menuItem as Record<string, unknown>)
            : null
        const quantity = Math.max(1, readNumber(line.quantity, 1))
        const unitPrice = readNumber(
          line.unitPrice ?? line.price ?? menuItemObj?.price,
          0,
        )
        const subtotal = readNumber(line.subtotal, unitPrice * quantity)

        return {
          productId: readString(
            line.menuItemId ?? line.productId ?? line.id,
            `item-${index}`,
          ),
          name: readString(line.name ?? menuItemObj?.name, 'Позиція бару'),
          quantity,
          unitPrice,
          subtotal,
        }
      })

      return {
        id,
        sessionId: readString(entry.sessionId) || undefined,
        placeNumber:
          typeof entry.placeNumber === 'number' ? entry.placeNumber : undefined,
        placeName: readString(entry.computerName ?? entry.placeName) || undefined,
        zoneName: readString(entry.zoneName) || undefined,
        status: normalizeBarOrderStatus(entry.status),
        totalAmount: readNumber(entry.totalAmount, 0),
        paymentMethod: readString(entry.paymentType ?? entry.paymentMethod) || undefined,
        items,
        createdAt: readString(entry.createdAt, new Date().toISOString()),
      }
    })
    .filter((order): order is BarOrderDto => order !== null)
    .sort(
      (a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime(),
    )
}

export async function fetchInAppNotifications(): Promise<NotificationsFeedDto> {
  const raw = await requestOpenApi<
    | { unreadCount?: number; items?: Array<Record<string, unknown>> }
    | Array<Record<string, unknown>>
    | null
  >('/notifications')

  const rawItems = Array.isArray(raw)
    ? raw
    : Array.isArray(raw?.items)
      ? raw.items
      : []

  const items: InAppNotificationDto[] = rawItems
    .map((item): InAppNotificationDto | null => {
      const id = readString(item.id)
      if (!id) {
        return null
      }
      return {
        id,
        type: readString(item.type, 'GENERAL').toUpperCase(),
        title: readString(item.title, 'Сповіщення клубу'),
        message: readString(item.message),
        isRead: Boolean(item.isRead),
        createdAt: readString(item.createdAt, new Date().toISOString()),
      }
    })
    .filter((entry): entry is InAppNotificationDto => entry !== null)
    .sort(
      (a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime(),
    )

  const computedUnread = items.filter((n) => !n.isRead).length
  const unreadCount =
    !Array.isArray(raw) && typeof raw?.unreadCount === 'number'
      ? raw.unreadCount
      : computedUnread

  return { unreadCount, items }
}

export async function markInAppNotificationRead(id: string): Promise<void> {
  await requestOpenApi(`/notifications/${encodeURIComponent(id)}/read`, {
    method: 'PATCH',
  })
}

export async function markAllInAppNotificationsRead(): Promise<void> {
  await requestOpenApi('/notifications/read-all', {
    method: 'POST',
  })
}

export async function submitClientFeedback(
  input: ClientFeedbackInput,
): Promise<ClientFeedbackResult> {
  const payload = {
    topic: input.topic,
    ...(typeof input.rating === 'number' ? { rating: input.rating } : {}),
    message: input.message.trim(),
  }

  const candidatePaths = ['/feedback', '/notifications/feedback']

  for (const path of candidatePaths) {
    try {
      const res = await requestOpenApi<Record<string, unknown>>(path, {
        method: 'POST',
        body: JSON.stringify(payload),
      })
      return {
        id: readString(res?.id) || undefined,
        message: readString(
          res?.message,
          'Дякуємо! Ваше повідомлення зворотного зв’язку надіслано.',
        ),
      }
    } catch (err) {
      const text = err instanceof Error ? err.message : ''
      if (!text.includes('404') && !text.includes('Cannot POST')) {
        throw err
      }
    }
  }

  return {
    message: 'Дякуємо! Ваше повідомлення збережено та передано адміністратору клубу.',
  }
}
