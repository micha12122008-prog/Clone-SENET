import { useCallback, useEffect, useMemo, useState, type FormEvent } from 'react'
import {
  fetchTournamentDetail,
  fetchTournaments,
  registerForTournament,
} from '../api/tournamentsApi'
import { localizeDynamicText } from '../i18n/localizeDynamicText'
import type { ShellLocale } from '../i18n/shellLabels'
import type { AuthSession } from '../types/auth'
import type {
  TournamentBracketType,
  TournamentDto,
  TournamentFormat,
  TournamentGame,
  TournamentStatus,
} from '../types/tournament'

interface TournamentsScreenProps {
  locale?: ShellLocale
  session: AuthSession | null
  onNavigateHome: () => void
  onNavigateProfile: () => void
  onRequireLogin: () => void
  onBalanceDelta?: (deltaAmount: number) => void
  onTournamentJoined?: (tournamentId: string) => void
  joinedTournamentIds?: string[]
}

const GAMES: Array<TournamentGame | 'ALL'> = ['ALL', 'CS2', 'DOTA2', 'VALORANT', 'FIFA']
const STATUSES: Array<TournamentStatus | 'ALL'> = [
  'ALL',
  'REGISTRATION',
  'LIVE',
  'COMPLETED',
]

const GAME_LABELS: Record<TournamentGame | 'ALL', Record<ShellLocale, string>> = {
  ALL: { uk: 'Усі ігри', en: 'All Games' },
  CS2: { uk: 'CS2', en: 'CS2' },
  DOTA2: { uk: 'Dota 2', en: 'Dota 2' },
  VALORANT: { uk: 'Valorant', en: 'Valorant' },
  FIFA: { uk: 'FIFA', en: 'FIFA' },
}

const FORMAT_LABELS: Record<TournamentFormat, Record<ShellLocale, string>> = {
  SOLO_1X1: { uk: '1×1 (Соло)', en: '1×1 (Solo)' },
  TEAM_5X5: { uk: '5×5 (Команда)', en: '5×5 (Team)' },
}

const BRACKET_LABELS: Record<TournamentBracketType, string> = {
  SINGLE_ELIMINATION: 'Single Elimination',
  DOUBLE_ELIMINATION: 'Double Elimination',
  ROUND_ROBIN: 'Round Robin',
}

const STATUS_BADGE_STYLES: Record<TournamentStatus, string> = {
  REGISTRATION: 'border-emerald-500/40 bg-emerald-500/15 text-emerald-300',
  LIVE: 'border-rose-500/50 bg-rose-500/20 text-rose-300',
  COMPLETED: 'border-zinc-700 bg-zinc-800/80 text-zinc-300',
}

const TOURNAMENTS_TEXT = {
  uk: {
    aria: 'Список турнірів клубу та подача заявок',
    badge: 'Кіберспортивні турніри',
    title: 'Турніри OBSIDIAN PC CLUB',
    subtitle:
      'Обирайте дисципліну, подавайте соло або командну заявку та стежте за результатами матчів.',
    backHomeBtn: '← На головну',
    openProfileBtn: 'Мій профіль',
    statusLabels: {
      ALL: 'Усі статуси',
      REGISTRATION: 'Реєстрація',
      LIVE: 'LIVE',
      COMPLETED: 'Завершено',
    } as Record<TournamentStatus | 'ALL', string>,
    prizePoolLabel: 'Призовий фонд',
    entryFeeLabel: 'Внесок',
    freeEntryLabel: 'Безкоштовно',
    slotsLabel: 'Слоти',
    formatLabel: 'Формат',
    dateLabel: 'Початок',
    streamLinkLabel: 'Дивитися трансляцію →',
    openDetailsBtn: 'Детальніше та заявка →',
    backToListBtn: '← До списку турнірів',
    loadingText: 'Завантаження турнірів...',
    emptyText: 'За обраними фільтрами турнірів не знайдено.',
    registerTitle: 'Подача заявки на турнір',
    alreadyRegisteredBadge: 'Ви вже зареєстровані на цей турнір',
    loginToRegisterBtn: 'Увійти для подачі заявки →',
    teamNameLabel: 'Назва команди',
    teamNamePlaceholder: 'Наприклад: Obsidian Five',
    teamMembersLabel: 'Нікнейми гравців команди (через кому)',
    teamMembersPlaceholder: 'player1, player2, player3, player4, player5',
    teamNameRequiredErr: 'Вкажіть назву команди для формату 5×5.',
    insufficientBalanceErr: 'Недостатньо коштів на балансі для оплати внеску.',
    submitSoloBtn: 'Подати соло-заявку',
    submitTeamBtn: 'Подати командну заявку',
    submittingBtn: 'Реєстрація...',
    registrationClosedNote: 'Реєстрацію на цей турнір уже закрито.',
    matchesTitle: 'Результати за списком матчів',
    noMatchesYet: 'Список матчів з’явиться після початку турніру.',
    winnerLabel: 'Переможець',
    awaitingWinner: 'Очікується результат від адміністратора',
    participantsTitle: 'Зареєстровані учасники',
    noParticipantsYet: 'Поки що немає зареєстрованих учасників.',
    currencyUnit: 'грн',
  },
  en: {
    aria: 'Club Tournaments List and Registration',
    badge: 'Esports Tournaments',
    title: 'OBSIDIAN PC CLUB Tournaments',
    subtitle:
      'Filter by game and status, submit a solo or team application, and follow match results.',
    backHomeBtn: '← Back to Home',
    openProfileBtn: 'My Profile',
    statusLabels: {
      ALL: 'All Statuses',
      REGISTRATION: 'Registration',
      LIVE: 'LIVE',
      COMPLETED: 'Completed',
    } as Record<TournamentStatus | 'ALL', string>,
    prizePoolLabel: 'Prize Pool',
    entryFeeLabel: 'Entry Fee',
    freeEntryLabel: 'Free',
    slotsLabel: 'Slots',
    formatLabel: 'Format',
    dateLabel: 'Start Date',
    streamLinkLabel: 'Watch Stream →',
    openDetailsBtn: 'Details & Apply →',
    backToListBtn: '← Back to Tournaments',
    loadingText: 'Loading tournaments...',
    emptyText: 'No tournaments match the selected filters.',
    registerTitle: 'Tournament Registration',
    alreadyRegisteredBadge: 'You are registered for this tournament',
    loginToRegisterBtn: 'Sign in to apply →',
    teamNameLabel: 'Team Name',
    teamNamePlaceholder: 'e.g. Obsidian Five',
    teamMembersLabel: 'Team Nicknames (comma-separated)',
    teamMembersPlaceholder: 'player1, player2, player3, player4, player5',
    teamNameRequiredErr: 'Please enter a team name for 5×5 format.',
    insufficientBalanceErr: 'Insufficient balance to pay the tournament entry fee.',
    submitSoloBtn: 'Submit Solo Application',
    submitTeamBtn: 'Submit Team Application',
    submittingBtn: 'Submitting...',
    registrationClosedNote: 'Registration for this tournament is closed.',
    matchesTitle: 'Match Results',
    noMatchesYet: 'Match list will appear once matches are scheduled.',
    winnerLabel: 'Winner',
    awaitingWinner: 'Awaiting result from administrator',
    participantsTitle: 'Registered Participants',
    noParticipantsYet: 'No participants registered yet.',
    currencyUnit: 'UAH',
  },
} as const

export function TournamentsScreen({
  locale = 'uk',
  session,
  onNavigateHome,
  onNavigateProfile,
  onRequireLogin,
  onBalanceDelta,
  onTournamentJoined,
  joinedTournamentIds = [],
}: TournamentsScreenProps) {
  const t = TOURNAMENTS_TEXT[locale]
  const userBalance = session?.user.balance ?? 0

  const [tournaments, setTournaments] = useState<TournamentDto[]>([])
  const [selectedGame, setSelectedGame] = useState<TournamentGame | 'ALL'>('ALL')
  const [selectedStatus, setSelectedStatus] = useState<TournamentStatus | 'ALL'>('ALL')
  const [selectedTournament, setSelectedTournament] = useState<TournamentDto | null>(null)

  const [isLoading, setIsLoading] = useState<boolean>(true)
  const [isLoadingDetail, setIsLoadingDetail] = useState<boolean>(false)
  const [errorMessage, setErrorMessage] = useState<string | null>(null)
  const [successMessage, setSuccessMessage] = useState<string | null>(null)

  const [teamName, setTeamName] = useState<string>('')
  const [teamMembersText, setTeamMembersText] = useState<string>(
    session?.user.username ?? '',
  )
  const [isSubmitting, setIsSubmitting] = useState<boolean>(false)

  const loadList = useCallback(async () => {
    try {
      const list = await fetchTournaments()
      setTournaments(list)
      setErrorMessage(null)
    } catch (err) {
      setErrorMessage(
        err instanceof Error ? err.message : 'Не вдалося завантажити турніри',
      )
    } finally {
      setIsLoading(false)
    }
  }, [])

  useEffect(() => {
    const timer = window.setTimeout(() => {
      void loadList()
    }, 0)
    return () => window.clearTimeout(timer)
  }, [loadList])

  const filteredTournaments = useMemo(
    () =>
      tournaments.filter((item) => {
        if (selectedGame !== 'ALL' && item.game !== selectedGame) return false
        if (selectedStatus !== 'ALL' && item.status !== selectedStatus) return false
        return true
      }),
    [selectedGame, selectedStatus, tournaments],
  )

  const handleOpenDetail = async (item: TournamentDto) => {
    setSelectedTournament(item)
    setErrorMessage(null)
    setSuccessMessage(null)
    setTeamName('')
    setTeamMembersText(session?.user.username ?? '')
    setIsLoadingDetail(true)
    try {
      const fresh = await fetchTournamentDetail(item.id)
      if (fresh) {
        setSelectedTournament(fresh)
      }
    } catch {
      return
    } finally {
      setIsLoadingDetail(false)
    }
  }

  const isCurrentUserRegistered = (tournament: TournamentDto): boolean => {
    if (tournament.isRegistered || joinedTournamentIds.includes(tournament.id)) {
      return true
    }
    if (!session) return false
    const currentNick = (session.user.username ?? '').toLowerCase()
    return tournament.participants.some(
      (p) =>
        p.userId === session.user.id ||
        (currentNick.length > 0 && p.name.toLowerCase() === currentNick),
    )
  }

  const handleRegisterSubmit = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault()
    if (!selectedTournament) return
    if (!session) {
      onRequireLogin()
      return
    }

    setErrorMessage(null)
    setSuccessMessage(null)

    if (selectedTournament.format === 'TEAM_5X5' && !teamName.trim()) {
      setErrorMessage(t.teamNameRequiredErr)
      return
    }

    if (selectedTournament.entryFee > 0 && userBalance < selectedTournament.entryFee) {
      setErrorMessage(t.insufficientBalanceErr)
      return
    }

    const parsedMembers = teamMembersText
      .split(/[\n,]+/)
      .map((name) => name.trim())
      .filter(Boolean)

    setIsSubmitting(true)
    try {
      const res = await registerForTournament(selectedTournament.id, {
        ...(selectedTournament.format === 'TEAM_5X5'
          ? {
              teamName: teamName.trim(),
              teamMembers:
                parsedMembers.length > 0
                  ? parsedMembers
                  : [session.user.username || session.user.email || 'player'],
            }
          : {}),
      })

      const feeToDeduct =
        res.entryFeeCharged > 0 ? res.entryFeeCharged : selectedTournament.entryFee
      if (feeToDeduct > 0 && onBalanceDelta) {
        onBalanceDelta(-feeToDeduct)
      }
      onTournamentJoined?.(selectedTournament.id)
      setSuccessMessage(res.message)

      const updated = await fetchTournamentDetail(selectedTournament.id).catch(
        () => null,
      )
      if (updated) {
        setSelectedTournament({ ...updated, isRegistered: true })
      } else {
        setSelectedTournament((prev) =>
          prev
            ? {
                ...prev,
                isRegistered: true,
                currentParticipants: prev.currentParticipants + 1,
              }
            : prev,
        )
      }
      void loadList()
    } catch (err) {
      setErrorMessage(
        err instanceof Error ? err.message : 'Не вдалося подати заявку на турнір',
      )
    } finally {
      setIsSubmitting(false)
    }
  }

  return (
    <section
      aria-label={t.aria}
      className="mx-auto flex w-full max-w-6xl flex-col gap-6 py-2 sm:py-4"
    >
      <div className="rounded-3xl border border-zinc-800 bg-zinc-900/90 p-5 shadow-2xl sm:p-7">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <span className="rounded-lg border border-violet-500/30 bg-violet-500/10 px-2.5 py-0.5 text-xs font-semibold text-violet-300">
              {t.badge}
            </span>
            <h1 className="mt-2 text-2xl font-extrabold text-white sm:text-3xl">
              {t.title}
            </h1>
            <p className="mt-1 max-w-2xl text-xs text-zinc-400 sm:text-sm">
              {t.subtitle}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={onNavigateHome}
              className="cursor-pointer rounded-xl border border-zinc-700 bg-zinc-800/80 px-4 py-2.5 text-xs font-semibold text-zinc-200 transition hover:bg-zinc-800"
            >
              {t.backHomeBtn}
            </button>
            {session && (
              <button
                type="button"
                onClick={onNavigateProfile}
                className="cursor-pointer rounded-xl border border-violet-500/40 bg-violet-500/10 px-4 py-2.5 text-xs font-semibold text-violet-300 transition hover:bg-violet-500/20"
              >
                {t.openProfileBtn}
              </button>
            )}
          </div>
        </div>
      </div>

      {errorMessage && (
        <div
          role="alert"
          className="rounded-2xl border border-rose-500/40 bg-rose-500/10 px-5 py-3.5 text-xs font-medium text-rose-200"
        >
          {errorMessage}
        </div>
      )}

      {successMessage && (
        <div
          role="status"
          className="rounded-2xl border border-emerald-500/40 bg-emerald-500/10 px-5 py-3.5 text-xs font-medium text-emerald-200"
        >
          {localizeDynamicText(successMessage, locale)}
        </div>
      )}

      {selectedTournament ? (
        <div className="space-y-6">
          <button
            type="button"
            onClick={() => {
              setSelectedTournament(null)
              setErrorMessage(null)
              setSuccessMessage(null)
            }}
            className="cursor-pointer rounded-xl border border-zinc-700 bg-zinc-900 px-4 py-2 text-xs font-semibold text-zinc-200 transition hover:bg-zinc-800"
          >
            {t.backToListBtn}
          </button>

          <div className="rounded-3xl border border-zinc-800 bg-zinc-900/90 p-6 shadow-xl sm:p-8">
            <div className="flex flex-wrap items-start justify-between gap-4 border-b border-zinc-800 pb-5">
              <div>
                <div className="flex flex-wrap items-center gap-2">
                  <span className="rounded-lg border border-violet-500/40 bg-violet-500/15 px-2.5 py-0.5 text-xs font-bold text-violet-200">
                    {GAME_LABELS[selectedTournament.game][locale]}
                  </span>
                  <span
                    className={`rounded-lg border px-2.5 py-0.5 text-xs font-bold ${STATUS_BADGE_STYLES[selectedTournament.status]}`}
                  >
                    {t.statusLabels[selectedTournament.status]}
                  </span>
                  <span className="rounded-lg border border-zinc-700 bg-zinc-950 px-2.5 py-0.5 text-xs font-semibold text-zinc-300">
                    {FORMAT_LABELS[selectedTournament.format][locale]} •{' '}
                    {BRACKET_LABELS[selectedTournament.bracketType]}
                  </span>
                </div>

                <h2 className="mt-3 text-2xl font-extrabold text-white">
                  {selectedTournament.title}
                </h2>
                {selectedTournament.description && (
                  <p className="mt-1.5 max-w-3xl text-xs leading-relaxed text-zinc-400 sm:text-sm">
                    {localizeDynamicText(selectedTournament.description, locale)}
                  </p>
                )}
              </div>

              {selectedTournament.streamUrl && (
                <a
                  href={selectedTournament.streamUrl}
                  target="_blank"
                  rel="noreferrer"
                  className="rounded-xl border border-rose-500/40 bg-rose-500/15 px-4 py-2.5 text-xs font-bold text-rose-200 transition hover:bg-rose-500/25"
                >
                  {t.streamLinkLabel}
                </a>
              )}
            </div>

            <div className="mt-5 grid grid-cols-2 gap-4 sm:grid-cols-4">
              <div className="rounded-2xl border border-zinc-800 bg-zinc-950 p-4">
                <div className="text-xs text-zinc-400">{t.prizePoolLabel}</div>
                <div className="mt-1 font-mono text-xl font-black text-amber-300">
                  {selectedTournament.prizePool} {t.currencyUnit}
                </div>
              </div>

              <div className="rounded-2xl border border-zinc-800 bg-zinc-950 p-4">
                <div className="text-xs text-zinc-400">{t.entryFeeLabel}</div>
                <div className="mt-1 font-mono text-xl font-black text-emerald-400">
                  {selectedTournament.entryFee === 0
                    ? t.freeEntryLabel
                    : `${selectedTournament.entryFee} ${t.currencyUnit}`}
                </div>
              </div>

              <div className="rounded-2xl border border-zinc-800 bg-zinc-950 p-4">
                <div className="text-xs text-zinc-400">{t.slotsLabel}</div>
                <div className="mt-1 font-mono text-xl font-black text-white">
                  {selectedTournament.currentParticipants} /{' '}
                  {selectedTournament.maxParticipants}
                </div>
              </div>

              <div className="rounded-2xl border border-zinc-800 bg-zinc-950 p-4">
                <div className="text-xs text-zinc-400">{t.dateLabel}</div>
                <div className="mt-1 font-mono text-sm font-bold text-zinc-100">
                  {new Date(selectedTournament.startTime).toLocaleString(
                    locale === 'en' ? 'en-US' : 'uk-UA',
                    {
                      day: '2-digit',
                      month: '2-digit',
                      year: 'numeric',
                      hour: '2-digit',
                      minute: '2-digit',
                    },
                  )}
                </div>
              </div>
            </div>

            <div className="mt-6 rounded-2xl border border-zinc-800 bg-zinc-950 p-5">
              <h3 className="text-base font-bold text-white">{t.registerTitle}</h3>

              {isCurrentUserRegistered(selectedTournament) ? (
                <div className="mt-3 inline-block rounded-xl border border-emerald-500/40 bg-emerald-500/15 px-4 py-2.5 text-xs font-bold text-emerald-300">
                  ✓ {t.alreadyRegisteredBadge}
                </div>
              ) : selectedTournament.status !== 'REGISTRATION' ? (
                <p className="mt-2 text-xs text-zinc-400">{t.registrationClosedNote}</p>
              ) : !session ? (
                <button
                  type="button"
                  onClick={onRequireLogin}
                  className="mt-3 cursor-pointer rounded-xl bg-violet-600 px-5 py-2.5 text-xs font-bold text-white transition hover:bg-violet-500"
                >
                  {t.loginToRegisterBtn}
                </button>
              ) : (
                <form onSubmit={handleRegisterSubmit} className="mt-4 space-y-4">
                  {selectedTournament.format === 'TEAM_5X5' && (
                    <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                      <div>
                        <label
                          htmlFor="tournament-team-name"
                          className="block text-xs font-medium text-zinc-300"
                        >
                          {t.teamNameLabel}
                        </label>
                        <input
                          id="tournament-team-name"
                          type="text"
                          value={teamName}
                          onChange={(e) => setTeamName(e.target.value)}
                          placeholder={t.teamNamePlaceholder}
                          className="mt-1.5 w-full rounded-xl border border-zinc-700 bg-zinc-900 px-3.5 py-2.5 text-sm text-white placeholder:text-zinc-500 focus:border-violet-500 focus:outline-none"
                        />
                      </div>

                      <div>
                        <label
                          htmlFor="tournament-team-members"
                          className="block text-xs font-medium text-zinc-300"
                        >
                          {t.teamMembersLabel}
                        </label>
                        <input
                          id="tournament-team-members"
                          type="text"
                          value={teamMembersText}
                          onChange={(e) => setTeamMembersText(e.target.value)}
                          placeholder={t.teamMembersPlaceholder}
                          className="mt-1.5 w-full rounded-xl border border-zinc-700 bg-zinc-900 px-3.5 py-2.5 text-sm text-white placeholder:text-zinc-500 focus:border-violet-500 focus:outline-none"
                        />
                      </div>
                    </div>
                  )}

                  <button
                    type="submit"
                    disabled={isSubmitting}
                    className="cursor-pointer rounded-xl bg-emerald-600 px-6 py-3 text-xs font-bold text-white shadow-lg shadow-emerald-600/20 transition hover:bg-emerald-500 disabled:opacity-50"
                  >
                    {isSubmitting
                      ? t.submittingBtn
                      : selectedTournament.format === 'TEAM_5X5'
                        ? t.submitTeamBtn
                        : t.submitSoloBtn}
                  </button>
                </form>
              )}
            </div>

            <div className="mt-6 grid grid-cols-1 gap-6 lg:grid-cols-12">
              <div className="rounded-2xl border border-zinc-800 bg-zinc-950 p-5 lg:col-span-8">
                <h3 className="text-base font-bold text-white">{t.matchesTitle}</h3>
                {isLoadingDetail ? (
                  <p className="mt-3 text-xs text-zinc-400">{t.loadingText}</p>
                ) : selectedTournament.matches.length === 0 ? (
                  <p className="mt-3 text-xs text-zinc-400">{t.noMatchesYet}</p>
                ) : (
                  <div className="mt-4 space-y-3">
                    {selectedTournament.matches.map((match) => (
                      <div
                        key={match.id}
                        className="rounded-xl border border-zinc-800 bg-zinc-900/70 p-4"
                      >
                        <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] text-zinc-400">
                          <span className="font-semibold text-zinc-300">
                            {localizeDynamicText(match.roundLabel, locale)}
                          </span>
                          <span className="font-mono uppercase">{match.status}</span>
                        </div>

                        <div className="mt-2 flex flex-wrap items-center justify-between gap-3">
                          <div className="text-sm font-bold text-white">
                            {match.participant1}{' '}
                            <span className="mx-2 text-zinc-500">vs</span>{' '}
                            {match.participant2}
                          </div>

                          {match.score1 !== null && match.score2 !== null && (
                            <div className="rounded-lg border border-zinc-700 bg-zinc-950 px-3 py-1 font-mono text-sm font-black text-violet-300">
                              {match.score1} : {match.score2}
                            </div>
                          )}
                        </div>

                        <div className="mt-2 text-xs">
                          {match.winnerName ? (
                            <span className="font-semibold text-emerald-300">
                              {t.winnerLabel}: {match.winnerName}
                            </span>
                          ) : (
                            <span className="text-zinc-500">{t.awaitingWinner}</span>
                          )}
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              <div className="rounded-2xl border border-zinc-800 bg-zinc-950 p-5 lg:col-span-4">
                <h3 className="text-base font-bold text-white">
                  {t.participantsTitle} ({selectedTournament.participants.length})
                </h3>
                {selectedTournament.participants.length === 0 ? (
                  <p className="mt-3 text-xs text-zinc-400">{t.noParticipantsYet}</p>
                ) : (
                  <ul className="mt-3 space-y-2">
                    {selectedTournament.participants.map((part) => (
                      <li
                        key={part.id}
                        className="rounded-xl border border-zinc-800 bg-zinc-900/70 px-3.5 py-2.5 text-xs"
                      >
                        <div className="font-bold text-white">{part.name}</div>
                        {part.teamMembers && part.teamMembers.length > 0 && (
                          <div className="mt-0.5 text-[11px] text-zinc-400">
                            {part.teamMembers.join(', ')}
                          </div>
                        )}
                      </li>
                    ))}
                  </ul>
                )}
              </div>
            </div>
          </div>
        </div>
      ) : (
        <div className="space-y-5">
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-zinc-800 bg-zinc-900/80 p-4">
            <div className="flex flex-wrap gap-2">
              {GAMES.map((gameKey) => {
                const active = selectedGame === gameKey
                return (
                  <button
                    key={gameKey}
                    type="button"
                    onClick={() => setSelectedGame(gameKey)}
                    className={`cursor-pointer rounded-xl border px-3.5 py-1.5 text-xs font-bold transition ${
                      active
                        ? 'border-violet-500 bg-violet-600 text-white'
                        : 'border-zinc-800 bg-zinc-950 text-zinc-300 hover:border-zinc-700 hover:text-white'
                    }`}
                  >
                    {GAME_LABELS[gameKey][locale]}
                  </button>
                )
              })}
            </div>

            <div className="flex flex-wrap gap-2">
              {STATUSES.map((statusKey) => {
                const active = selectedStatus === statusKey
                return (
                  <button
                    key={statusKey}
                    type="button"
                    onClick={() => setSelectedStatus(statusKey)}
                    className={`cursor-pointer rounded-xl border px-3 py-1.5 text-xs font-bold transition ${
                      active
                        ? 'border-emerald-500 bg-emerald-600 text-white'
                        : 'border-zinc-800 bg-zinc-950 text-zinc-400 hover:border-zinc-700 hover:text-white'
                    }`}
                  >
                    {t.statusLabels[statusKey]}
                  </button>
                )
              })}
            </div>
          </div>

          {isLoading ? (
            <div className="rounded-3xl border border-zinc-800 bg-zinc-900/80 p-10 text-center text-sm text-zinc-400">
              {t.loadingText}
            </div>
          ) : filteredTournaments.length === 0 ? (
            <div className="rounded-3xl border border-zinc-800 bg-zinc-900/80 p-10 text-center text-sm text-zinc-400">
              {t.emptyText}
            </div>
          ) : (
            <div className="grid grid-cols-1 gap-5 md:grid-cols-2">
              {filteredTournaments.map((item) => (
                <article
                  key={item.id}
                  className="flex flex-col justify-between rounded-3xl border border-zinc-800 bg-zinc-900/90 p-5 shadow-xl transition hover:border-violet-500/40"
                >
                  <div>
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span className="rounded-lg border border-violet-500/40 bg-violet-500/15 px-2.5 py-0.5 text-xs font-bold text-violet-200">
                        {GAME_LABELS[item.game][locale]}
                      </span>
                      <span
                        className={`rounded-lg border px-2.5 py-0.5 text-xs font-bold ${STATUS_BADGE_STYLES[item.status]}`}
                      >
                        {t.statusLabels[item.status]}
                      </span>
                    </div>

                    <h2 className="mt-3 text-lg font-extrabold text-white">
                      {item.title}
                    </h2>
                    <div className="mt-1 text-xs text-zinc-400">
                      {t.formatLabel}: {FORMAT_LABELS[item.format][locale]} •{' '}
                      {BRACKET_LABELS[item.bracketType]}
                    </div>

                    <div className="mt-4 grid grid-cols-3 gap-2 rounded-2xl border border-zinc-800 bg-zinc-950 p-3 text-xs">
                      <div>
                        <div className="text-[11px] text-zinc-400">{t.prizePoolLabel}</div>
                        <div className="mt-0.5 font-mono font-bold text-amber-300">
                          {item.prizePool} {t.currencyUnit}
                        </div>
                      </div>
                      <div>
                        <div className="text-[11px] text-zinc-400">{t.entryFeeLabel}</div>
                        <div className="mt-0.5 font-mono font-bold text-emerald-400">
                          {item.entryFee === 0
                            ? t.freeEntryLabel
                            : `${item.entryFee} ${t.currencyUnit}`}
                        </div>
                      </div>
                      <div>
                        <div className="text-[11px] text-zinc-400">{t.slotsLabel}</div>
                        <div className="mt-0.5 font-mono font-bold text-white">
                          {item.currentParticipants}/{item.maxParticipants}
                        </div>
                      </div>
                    </div>
                  </div>

                  <div className="mt-4 flex flex-wrap items-center justify-between gap-2 border-t border-zinc-800 pt-4">
                    <span className="font-mono text-xs text-zinc-400">
                      {new Date(item.startTime).toLocaleDateString(
                        locale === 'en' ? 'en-US' : 'uk-UA',
                        { day: '2-digit', month: '2-digit', year: 'numeric' },
                      )}
                    </span>

                    <button
                      type="button"
                      onClick={() => handleOpenDetail(item)}
                      className="cursor-pointer rounded-xl bg-violet-600 px-4 py-2 text-xs font-bold text-white transition hover:bg-violet-500"
                    >
                      {t.openDetailsBtn}
                    </button>
                  </div>
                </article>
              ))}
            </div>
          )}
        </div>
      )}
    </section>
  )
}
