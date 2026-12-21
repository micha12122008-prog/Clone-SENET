export type BarCategoryKey =
  | 'all'
  | 'coffee'
  | 'energy'
  | 'soda'
  | 'tea'
  | 'snacks'
  | 'fastfood'
  | 'pizza'
  | 'desserts'
  | 'dymochok'

export type BarOrderStatus = 'new' | 'preparing' | 'issued'

export type BarOrderPaymentMethod = 'BALANCE' | 'ON_SITE'

export interface BarMenuItemDto {
  id: string
  name: string
  category: Exclude<BarCategoryKey, 'all'>
  rawCategory: string
  description?: string
  price: number
  isAvailable: boolean
  isDymochok: boolean
}

export interface BarOrderLineDto {
  productId: string
  name: string
  quantity: number
  unitPrice: number
  subtotal: number
}

export interface BarOrderDto {
  id: string
  sessionId?: string
  placeNumber?: number
  placeName?: string
  zoneName?: string
  status: BarOrderStatus
  totalAmount: number
  paymentMethod?: string
  items: BarOrderLineDto[]
  createdAt: string
}

export interface CreateBarOrderInput {
  sessionId: string
  computerId: string
  placeNumber: number
  paymentMethod: BarOrderPaymentMethod
  items: Array<{
    productId: string
    quantity: number
  }>
}

export interface CreateBarOrderResult {
  orderId: string
  status: BarOrderStatus
  totalAmount: number
  newBalance?: number
  message: string
}

export interface InAppNotificationDto {
  id: string
  type: string
  title: string
  message: string
  isRead: boolean
  createdAt: string
}

export interface NotificationsFeedDto {
  unreadCount: number
  items: InAppNotificationDto[]
}

export interface ClientFeedbackInput {
  topic: string
  rating?: number
  message: string
}

export interface ClientFeedbackResult {
  id?: string
  message: string
}
