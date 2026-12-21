import type { AuthUserDto } from '../types/auth'
import type {
  AchievementDto,
  ClientSessionHistoryItemDto,
  RegisterTournamentInput,
  RegisterTournamentResult,
  TournamentBracketType,
  TournamentDto,
  TournamentFormat,
  TournamentGame,
  TournamentMatchDto,
  TournamentParticipantDto,
  TournamentStatus,
} from '../types/tournament'
import { requestOpenApi } from './openapiClient'

function readString(value: unknown, fallback = ''): string {
  return typeof value === 'string' && value.trim().length > 0 ? value.trim() : fallback
}

function readNumber(value: unknown, fallback = 0): number {
  const num = Number(value)
  return Number.isFinite(num) ? num : fallback
}

const GAME_LOOKUP: Record<string, TournamentGame> = {
  CS2: 'CS2',
  'CS 2': 'CS2',
  DOTA2: 'DOTA2',
  'DOTA 2': 'DOTA2',
  VALORANT: 'VALORANT',
  FIFA: 'FIFA',
}

const STATUS_LOOKUP: Record<string, TournamentStatus> = {
  REGISTRATION: 'REGISTRATION',
  REGISTRATION_OPEN: 'REGISTRATION',
  РЕЄСТРАЦІЯ: 'REGISTRATION',
  LIVE: 'LIVE',
  COMPLETED: 'COMPLETED',
  FINISHED: 'COMPLETED',
  ЗАВЕРШЕНО: 'COMPLETED',
}

const FORMAT_LOOKUP: Record<string, TournamentFormat> = {
  SOLO_1X1: 'SOLO_1X1',
  '1X1': 'SOLO_1X1',
  '1×1': 'SOLO_1X1',
  SOLO: 'SOLO_1X1',
  TEAM_5X5: 'TEAM_5X5',
  '5X5': 'TEAM_5X5',
  '5×5': 'TEAM_5X5',
  TEAM: 'TEAM_5X5',
}

const BRACKET_LOOKUP: Record<string, TournamentBracketType> = {
  SINGLE_ELIMINATION: 'SINGLE_ELIMINATION',
  'SINGLE ELIMINATION': 'SINGLE_ELIMINATION',
  DOUBLE_ELIMINATION: 'DOUBLE_ELIMINATION',
  'DOUBLE ELIMINATION': 'DOUBLE_ELIMINATION',
  ROUND_ROBIN: 'ROUND_ROBIN',
  'ROUND ROBIN': 'ROUND_ROBIN',
}

function normalizeGame(raw: unknown): TournamentGame {
  const key = readString(raw, 'CS2').toUpperCase()
  return GAME_LOOKUP[key] ?? 'CS2'
}

function normalizeStatus(raw: unknown): TournamentStatus {
  const key = readString(raw, 'REGISTRATION').toUpperCase()
  return STATUS_LOOKUP[key] ?? 'REGISTRATION'
}

function normalizeFormat(raw: unknown): TournamentFormat {
  const key = readString(raw, 'SOLO_1X1').toUpperCase()
  return FORMAT_LOOKUP[key] ?? 'SOLO_1X1'
}

function normalizeBracket(raw: unknown): TournamentBracketType {
  const key = readString(raw, 'SINGLE_ELIMINATION').toUpperCase()
  return BRACKET_LOOKUP[key] ?? 'SINGLE_ELIMINATION'
}

function mapMatch(raw: Record<string, unknown>, idx: number): TournamentMatchDto {
  const winnerId = readString(raw.winnerId) || null
  const winnerName =
    readString(raw.winnerName ?? raw.winner) ||
    (winnerId && winnerId === readString(raw.participant1Id)
      ? readString(raw.participant1 ?? raw.team1 ?? raw.player1)
      : winnerId && winnerId === readString(raw.participant2Id)
        ? readString(raw.participant2 ?? raw.team2 ?? raw.player2)
        : null)

  return {
    id: readString(raw.id, `match-${idx + 1}`),
    order: readNumber(raw.order ?? raw.matchOrder ?? raw.round, idx + 1),
    roundLabel: readString(raw.roundLabel ?? raw.stage ?? raw.roundName, `Матч #${idx + 1}`),
    participant1: readString(
      raw.participant1 ?? raw.team1 ?? raw.player1 ?? raw.player1Name,
      'TBD',
    ),
    participant2: readString(
      raw.participant2 ?? raw.team2 ?? raw.player2 ?? raw.player2Name,
      'TBD',
    ),
    score1: typeof raw.score1 === 'number' ? raw.score1 : null,
    score2: typeof raw.score2 === 'number' ? raw.score2 : null,
    winnerId,
    winnerName,
    status: readString(raw.status, winnerName || winnerId ? 'COMPLETED' : 'PENDING'),
  }
}

function mapParticipant(
  raw: Record<string, unknown>,
  idx: number,
): TournamentParticipantDto {
  const userObj =
    typeof raw.user === 'object' && raw.user !== null
      ? (raw.user as Record<string, unknown>)
      : null
  const teamMembers = Array.isArray(raw.teamMembers)
    ? raw.teamMembers.map(String).filter(Boolean)
    : undefined

  return {
    id: readString(raw.id, `part-${idx + 1}`),
    userId: readString(raw.userId ?? userObj?.id) || undefined,
    name: readString(
      raw.teamName ?? raw.username ?? raw.name ?? userObj?.username,
      `Учасник #${idx + 1}`,
    ),
    teamName: readString(raw.teamName) || undefined,
    teamMembers,
    createdAt: readString(raw.createdAt) || undefined,
  }
}

function mapTournament(raw: Record<string, unknown>): TournamentDto | null {
  const id = readString(raw.id)
  const title = readString(raw.title ?? raw.name)
  if (!id || !title) {
    return null
  }

  const rawMatches = Array.isArray(raw.matches)
    ? (raw.matches as Array<Record<string, unknown>>)
    : Array.isArray(raw.bracket)
      ? (raw.bracket as Array<Record<string, unknown>>)
      : []

  const rawParticipants = Array.isArray(raw.applications)
    ? (raw.applications as Array<Record<string, unknown>>)
    : Array.isArray(raw.participants)
      ? (raw.participants as Array<Record<string, unknown>>)
      : []

  const participants = rawParticipants.map(mapParticipant)
  const currentParticipants = readNumber(
    raw.currentParticipants ?? raw.participantsCount ?? raw.registeredCount,
    participants.length,
  )

  return {
    id,
    title,
    description: readString(raw.description) || undefined,
    game: normalizeGame(raw.game),
    status: normalizeStatus(raw.status),
    format: normalizeFormat(raw.format),
    bracketType: normalizeBracket(raw.bracketType ?? raw.gridType),
    prizePool: readNumber(raw.prizePool, 0),
    entryFee: readNumber(raw.entryFee, 0),
    maxParticipants: Math.max(
      2,
      readNumber(raw.maxSlots ?? raw.maxParticipants ?? raw.slots, 16),
    ),
    currentParticipants,
    startTime: readString(raw.startTime ?? raw.date, new Date().toISOString()),
    streamUrl: readString(raw.streamUrl) || undefined,
    isRegistered: typeof raw.isRegistered === 'boolean' ? raw.isRegistered : undefined,
    matches: rawMatches.map(mapMatch).sort((a, b) => a.order - b.order),
    participants,
  }
}

export async function fetchTournaments(filters?: {
  game?: TournamentGame | 'ALL'
  status?: TournamentStatus | 'ALL'
}): Promise<TournamentDto[]> {
  const params = new URLSearchParams()
  if (filters?.game && filters.game !== 'ALL') {
    params.set('game', filters.game)
  }
  if (filters?.status && filters.status !== 'ALL') {
    params.set('status', filters.status)
  }
  const suffix = params.toString() ? `?${params.toString()}` : ''
  const raw = await requestOpenApi<
    Array<Record<string, unknown>> | { items?: Array<Record<string, unknown>> }
  >(`/tournaments${suffix}`)

  const list = Array.isArray(raw) ? raw : Array.isArray(raw?.items) ? raw.items : []
  return list
    .map(mapTournament)
    .filter((entry): entry is TournamentDto => entry !== null)
}

export async function fetchMyTournaments(): Promise<TournamentDto[]> {
  const raw = await requestOpenApi<
    Array<Record<string, unknown>> | { items?: Array<Record<string, unknown>> }
  >('/tournaments/my')
  const list = Array.isArray(raw) ? raw : Array.isArray(raw?.items) ? raw.items : []
  return list
    .map((item): TournamentDto | null => {
      const tourObj =
        typeof item.tournament === 'object' && item.tournament !== null
          ? (item.tournament as Record<string, unknown>)
          : item
      const mapped = mapTournament(tourObj)
      return mapped ? { ...mapped, isRegistered: true } : null
    })
    .filter((entry): entry is TournamentDto => entry !== null)
}

export async function fetchTournamentDetail(id: string): Promise<TournamentDto | null> {
  const raw = await requestOpenApi<Record<string, unknown> | null>(
    `/tournaments/${encodeURIComponent(id)}`,
  )
  if (!raw || typeof raw !== 'object') {
    return null
  }
  return mapTournament(raw)
}

export async function registerForTournament(
  tournamentId: string,
  input: RegisterTournamentInput,
): Promise<RegisterTournamentResult> {
  const body: Record<string, unknown> = {}
  if (input.teamName?.trim()) {
    body.teamName = input.teamName.trim()
  }
  if (input.teamMembers && input.teamMembers.length > 0) {
    body.teamMembers = input.teamMembers.map((m) => m.trim()).filter(Boolean)
  }

  const res = await requestOpenApi<Record<string, unknown>>(
    `/tournaments/${encodeURIComponent(tournamentId)}/register`,
    {
      method: 'POST',
      body: JSON.stringify(body),
    },
  )

  return {
    tournamentId: readString(res.tournamentId, tournamentId),
    entryFeeCharged: readNumber(res.entryFeeCharged ?? res.entryFee, 0),
    newBalance: typeof res.newBalance === 'number' ? res.newBalance : undefined,
    message: readString(res.message, 'Заявку на участь у турнірі успішно подано!'),
  }
}

export const FOUR_CLUB_ACHIEVEMENTS: Array<
  Pick<AchievementDto, 'code' | 'title' | 'description' | 'rewardFrame'>
> = [
  {
    code: 'CLUB_10_HOURS',
    title: '10 годин у клубі',
    description: 'Награти 10 годин у клубі OBSIDIAN PC CLUB',
    rewardFrame: 'frame_10h_veteran',
  },
  {
    code: 'CLUB_50_HOURS',
    title: '50 годин у клубі',
    description: 'Награти 50 годин у клубі OBSIDIAN PC CLUB',
    rewardFrame: 'frame_50h_legend',
  },
  {
    code: 'EARLY_BIRD_08',
    title: 'Рання пташка (до 08:00)',
    description: 'Почати ігрову сесію до 08:00 ранку',
    rewardFrame: 'frame_early_bird',
  },
  {
    code: 'TEN_DRINKS_SESSION',
    title: '10 напоїв за одну сесію',
    description: 'Замовити 10 напоїв із бару протягом однієї сесії',
    rewardFrame: 'frame_bar_champion',
  },
]

function mapRawAchievement(raw: Record<string, unknown>, idx: number): AchievementDto {
  const achObj =
    typeof raw.achievement === 'object' && raw.achievement !== null
      ? (raw.achievement as Record<string, unknown>)
      : raw

  const unlocked = Boolean(
    raw.unlocked ?? raw.isUnlocked ?? raw.unlockedAt ?? raw.earnedAt,
  )

  return {
    id: readString(achObj.id ?? raw.id, `ach-${idx + 1}`),
    code: readString(achObj.code ?? raw.code, `ACH_${idx + 1}`),
    title: readString(achObj.title ?? achObj.name ?? raw.title, `Досягнення #${idx + 1}`),
    description: readString(achObj.description ?? raw.description),
    rewardFrame: readString(achObj.rewardFrame ?? raw.rewardFrame) || undefined,
    unlocked,
    unlockedAt: readString(raw.unlockedAt ?? raw.earnedAt) || undefined,
  }
}

export async function fetchMyAchievements(): Promise<AchievementDto[]> {
  try {
    const raw = await requestOpenApi<
      Array<Record<string, unknown>> | { items?: Array<Record<string, unknown>> }
    >('/achievements/my')

    const list = Array.isArray(raw) ? raw : Array.isArray(raw?.items) ? raw.items : []
    if (list.length > 0) {
      return list.slice(0, 4).map(mapRawAchievement)
    }
  } catch {
    const fallbackRaw = await requestOpenApi<
      Array<Record<string, unknown>> | { items?: Array<Record<string, unknown>> }
    >('/achievements').catch(() => [])
    const list = Array.isArray(fallbackRaw)
      ? fallbackRaw
      : Array.isArray(fallbackRaw?.items)
        ? fallbackRaw.items
        : []
    if (list.length > 0) {
      return list.slice(0, 4).map(mapRawAchievement)
    }
  }

  return FOUR_CLUB_ACHIEVEMENTS.map((item, idx) => ({
    id: `club-ach-${idx + 1}`,
    ...item,
    unlocked: false,
  }))
}

export async function equipAchievementFrame(
  frameCode: string,
): Promise<{ frameCode: string; message: string }> {
  const res = await requestOpenApi<Record<string, unknown>>(
    '/achievements/equip-frame',
    {
      method: 'POST',
      body: JSON.stringify({ frameCode }),
    },
  )
  return {
    frameCode: readString(res.frameCode ?? res.avatarFrame, frameCode),
    message: readString(res.message, 'Рамку досягнення застосовано до профілю.'),
  }
}

export async function fetchMySessionHistory(
  userId?: string,
): Promise<ClientSessionHistoryItemDto[]> {
  const candidatePaths = [
    ...(userId ? [`/users/${encodeURIComponent(userId)}/sessions`] : []),
    '/sessions/my',
    '/sessions/my-history',
    '/sessions/history',
  ]

  for (const path of candidatePaths) {
    try {
      const raw = await requestOpenApi<
        Array<Record<string, unknown>> | { items?: Array<Record<string, unknown>> }
      >(path)
      const list = Array.isArray(raw) ? raw : Array.isArray(raw?.items) ? raw.items : []
      return list
        .map((entry, idx): ClientSessionHistoryItemDto => {
          const placeObj =
            typeof entry.place === 'object' && entry.place !== null
              ? (entry.place as Record<string, unknown>)
              : null
          const zoneObj =
            placeObj && typeof placeObj.zone === 'object' && placeObj.zone !== null
              ? (placeObj.zone as Record<string, unknown>)
              : null
          const tariffObj =
            typeof entry.tariff === 'object' && entry.tariff !== null
              ? (entry.tariff as Record<string, unknown>)
              : null

          return {
            id: readString(entry.id, `sess-hist-${idx + 1}`),
            placeName: readString(
              entry.computerName ?? entry.placeName ?? placeObj?.name,
              'PC',
            ),
            zoneName: readString(entry.zoneName ?? zoneObj?.name, 'Standard Zone'),
            tariffName: readString(
              entry.tariffName ?? tariffObj?.name,
              'Погодинний тариф',
            ),
            startTime: readString(entry.startTime, new Date().toISOString()),
            endTime: readString(entry.actualEndTime ?? entry.endTime) || undefined,
            durationMinutes: readNumber(
              entry.durationMinutes ?? entry.activeDurationMinutes,
              0,
            ),
            totalCost: readNumber(entry.totalCost ?? entry.currentCost, 0),
            status: readString(entry.status, entry.isActive ? 'ACTIVE' : 'FINISHED'),
          }
        })
        .sort(
          (a, b) => new Date(b.startTime).getTime() - new Date(a.startTime).getTime(),
        )
    } catch (err) {
      const text = err instanceof Error ? err.message : ''
      if (!text.includes('404') && !text.includes('Cannot GET')) {
        return []
      }
    }
  }

  return []
}

export async function updateClientProfile(input: {
  firstName?: string
  lastName?: string
  phone?: string
  profileStatus?: string
}): Promise<{ user?: Partial<AuthUserDto>; message: string }> {
  const payload: Record<string, string> = {}
  if (input.firstName?.trim()) payload.firstName = input.firstName.trim()
  if (input.lastName?.trim()) payload.lastName = input.lastName.trim()
  if (input.phone?.trim()) payload.phone = input.phone.trim()
  if (input.profileStatus?.trim()) payload.profileStatus = input.profileStatus.trim()

  const res = await requestOpenApi<Record<string, unknown>>('/users/profile', {
    method: 'PATCH',
    body: JSON.stringify(payload),
  })

  const userObj =
    typeof res.user === 'object' && res.user !== null
      ? (res.user as Partial<AuthUserDto>)
      : undefined

  return {
    user: userObj,
    message: readString(res.message, 'Профіль успішно оновлено.'),
  }
}

export async function changeClientPassword(input: {
  currentPassword: string
  newPassword: string
}): Promise<{ message: string }> {
  const res = await requestOpenApi<Record<string, unknown>>('/auth/change-password', {
    method: 'POST',
    body: JSON.stringify(input),
  })
  return {
    message: readString(res.message, 'Пароль успішно змінено.'),
  }
}

export async function requestAccountDeletionStub(): Promise<{
  deleted: boolean
  message: string
}> {
  const res = await requestOpenApi<Record<string, unknown>>('/users/account', {
    method: 'DELETE',
  })
  return {
    deleted: Boolean(res?.deleted),
    message: readString(
      res?.message,
      'Заглушка: реальне видалення акаунта вимкнено, ваш обліковий запис залишився без змін.',
    ),
  }
}

export async function fetchLegalStubPages(): Promise<
  Array<{ slug: string; title: string; message: string }>
> {
  const res = await requestOpenApi<{
    pages?: Array<{ slug?: string; title?: string; message?: string }>
  }>('/settings/legal')
  const pages = Array.isArray(res?.pages) ? res.pages : []
  return pages.map((p, idx) => ({
    slug: readString(p.slug, `legal-${idx + 1}`),
    title: readString(p.title, 'Юридична сторінка'),
    message: readString(p.message, 'Юридична сторінка-заглушка'),
  }))
}
