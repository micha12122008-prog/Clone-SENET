export type TournamentGame = 'CS2' | 'DOTA2' | 'VALORANT' | 'FIFA'

export type TournamentStatus = 'REGISTRATION' | 'LIVE' | 'COMPLETED'

export type TournamentFormat = 'SOLO_1X1' | 'TEAM_5X5'

export type TournamentBracketType =
  | 'SINGLE_ELIMINATION'
  | 'DOUBLE_ELIMINATION'
  | 'ROUND_ROBIN'

export interface TournamentMatchDto {
  id: string
  order: number
  roundLabel: string
  participant1: string
  participant2: string
  score1: number | null
  score2: number | null
  winnerId?: string | null
  winnerName?: string | null
  status: string
}

export interface TournamentParticipantDto {
  id: string
  userId?: string
  name: string
  teamName?: string
  teamMembers?: string[]
  createdAt?: string
}

export interface TournamentDto {
  id: string
  title: string
  description?: string
  game: TournamentGame
  status: TournamentStatus
  format: TournamentFormat
  bracketType: TournamentBracketType
  prizePool: number
  entryFee: number
  maxParticipants: number
  currentParticipants: number
  startTime: string
  streamUrl?: string
  isRegistered?: boolean
  matches: TournamentMatchDto[]
  participants: TournamentParticipantDto[]
}

export interface RegisterTournamentInput {
  teamName?: string
  teamMembers?: string[]
}

export interface RegisterTournamentResult {
  tournamentId: string
  entryFeeCharged: number
  newBalance?: number
  message: string
}

export interface AchievementDto {
  id: string
  code: string
  title: string
  description: string
  rewardFrame?: string
  unlocked: boolean
  unlockedAt?: string
}

export interface ClientSessionHistoryItemDto {
  id: string
  placeName: string
  zoneName: string
  tariffName: string
  startTime: string
  endTime?: string
  durationMinutes: number
  totalCost: number
  status: string
}

export interface ProfileCustomizationState {
  avatarUrl: string
  bannerId: string
  statusText: string
  equippedFrame: string
}

export interface ClientSettingsPreferences {
  notifyBookings: boolean
  notifyOrders: boolean
  notifyTournaments: boolean
  notifyNextVisit: boolean
  profilePublic: boolean
  showAchievements: boolean
  showTournaments: boolean
}
