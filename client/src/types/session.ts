import type { PaymentMethod } from './openapi'

export type LiveSessionStateStatus = 'ACTIVE' | 'PAUSED' | 'FINISHED'

export interface LiveSessionDto {
  id: string
  placeId: string
  placeNumber: number
  placeName: string
  zoneName: string
  tariffId?: string
  tariffName: string
  hourlyRate?: number
  startTime: string
  plannedEndTime?: string
  actualEndTime?: string
  pausedAt?: string | null
  pausedDurationSec: number
  durationMinutes: number
  remainingSeconds: number
  currentCost: number
  isPaused: boolean
  status: LiveSessionStateStatus
  syncedAtMs: number
}

export interface StopSessionResultDto {
  sessionId: string
  placeName: string
  zoneName: string
  tariffName: string
  status: 'FINISHED'
  totalCost: number
  durationMinutes: number
  actualEndTime: string
  message: string
}

export interface SubmitSessionReviewInput {
  sessionId: string
  rating: number
  comment?: string
}

export interface SubmitSessionReviewResult {
  sessionId: string
  rating: number
  comment?: string
  message: string
}

export interface EducationalTopUpInput {
  amount: number
  method: PaymentMethod
}

export interface BalanceLedgerEntryDto {
  id: string
  amount: number
  balanceBefore?: number
  balanceAfter?: number
  description: string
  method?: string
  isCashAdmin?: boolean
  createdAt: string
}
