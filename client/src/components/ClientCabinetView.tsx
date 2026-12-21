import { useEffect, useMemo, useState, type ChangeEvent, type FormEvent } from 'react'
import { fetchMyBalanceLedger, topUpClientBalance } from '../api/sessionsApi'
import {
  equipAchievementFrame,
  fetchMyAchievements,
  fetchMySessionHistory,
  fetchMyTournaments,
  fetchTournaments,
  updateClientProfile,
} from '../api/tournamentsApi'
import { localizeDynamicText } from '../i18n/localizeDynamicText'
import { SHELL_LABELS, type ShellLocale } from '../i18n/shellLabels'
import type { AuthSession, AuthUserDto } from '../types/auth'
import type { BalanceLedgerEntryDto } from '../types/session'
import type {
  AchievementDto,
  ClientSessionHistoryItemDto,
  ProfileCustomizationState,
  TournamentDto,
} from '../types/tournament'

interface ClientCabinetViewProps {
  locale?: ShellLocale
  session: AuthSession
  onLogout: () => void
  onBalanceUpdated?: (newBalance: number) => void
  onUserUpdated?: (patch: Partial<AuthUserDto>) => void
  onNavigateTournaments?: () => void
  onNavigateSettings?: () => void
  joinedTournamentIds?: string[]
}

const TOP_UP_PRESETS = [100, 200, 500] as const

const AVATAR_LIBRARY: Array<{ id: string; label: string; dataUri: string }> = [
  {
    id: 'cyber-violet',
    label: 'Cyber Neon',
    dataUri:
      "data:image/svg+xml;utf8,<svg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 80 80'><rect width='80' height='80' rx='20' fill='%232e1065'/><circle cx='40' cy='32' r='14' fill='%23a78bfa'/><path d='M16 70c4-15 14-22 24-22s20 7 24 22' fill='%237c3aed'/></svg>",
  },
  {
    id: 'emerald-pro',
    label: 'Emerald Pro',
    dataUri:
      "data:image/svg+xml;utf8,<svg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 80 80'><rect width='80' height='80' rx='20' fill='%23022c22'/><polygon points='40,14 62,40 40,66 18,40' fill='%2334d399'/><circle cx='40' cy='40' r='10' fill='%23059669'/></svg>",
  },
  {
    id: 'amber-ace',
    label: 'Amber Ace',
    dataUri:
      "data:image/svg+xml;utf8,<svg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 80 80'><rect width='80' height='80' rx='20' fill='%23451a03'/><circle cx='40' cy='40' r='22' fill='%23f59e0b'/><polygon points='40,22 46,35 60,37 50,46 52,60 40,53 28,60 30,46 20,37 34,35' fill='%23fef3c7'/></svg>",
  },
  {
    id: 'crimson-sniper',
    label: 'Crimson Aim',
    dataUri:
      "data:image/svg+xml;utf8,<svg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 80 80'><rect width='80' height='80' rx='20' fill='%234c0519'/><circle cx='40' cy='40' r='20' fill='none' stroke='%23fb7185' stroke-width='5'/><line x1='40' y1='12' x2='40' y2='68' stroke='%23fda4af' stroke-width='4'/><line x1='12' y1='40' x2='68' y2='40' stroke='%23fda4af' stroke-width='4'/></svg>",
  },
]

const BANNER_PRESETS: Array<{ id: string; label: string; className: string }> = [
  {
    id: 'obsidian-violet',
    label: 'Obsidian Violet',
    className: 'from-violet-950 via-zinc-900 to-fuchsia-950',
  },
  {
    id: 'cyber-emerald',
    label: 'Cyber Emerald',
    className: 'from-emerald-950 via-zinc-900 to-cyan-950',
  },
  {
    id: 'arena-gold',
    label: 'Arena Gold',
    className: 'from-amber-950 via-zinc-900 to-rose-950',
  },
]

const FRAME_STYLES: Record<string, string> = {
  none: 'ring-2 ring-zinc-700',
  frame_10h_veteran: 'ring-4 ring-violet-400 shadow-lg shadow-violet-500/40',
  frame_50h_legend: 'ring-4 ring-amber-400 shadow-lg shadow-amber-500/40',
  frame_early_bird: 'ring-4 ring-cyan-400 shadow-lg shadow-cyan-500/40',
  frame_bar_champion: 'ring-4 ring-emerald-400 shadow-lg shadow-emerald-500/40',
}

const PROFILE_STORAGE_PREFIX = 'obsidian_profile_custom_'

function loadProfileCustomization(userId: string): ProfileCustomizationState {
  try {
    const raw = window.localStorage.getItem(`${PROFILE_STORAGE_PREFIX}${userId}`)
    if (raw) {
      const parsed = JSON.parse(raw) as Partial<ProfileCustomizationState>
      return {
        avatarUrl: parsed.avatarUrl || AVATAR_LIBRARY[0].dataUri,
        bannerId: parsed.bannerId || BANNER_PRESETS[0].id,
        statusText: parsed.statusText || 'Готовий до катки',
        equippedFrame: parsed.equippedFrame || 'none',
      }
    }
  } catch {
    return {
      avatarUrl: AVATAR_LIBRARY[0].dataUri,
      bannerId: BANNER_PRESETS[0].id,
      statusText: 'Готовий до катки',
      equippedFrame: 'none',
    }
  }
  return {
    avatarUrl: AVATAR_LIBRARY[0].dataUri,
    bannerId: BANNER_PRESETS[0].id,
    statusText: 'Готовий до катки',
    equippedFrame: 'none',
  }
}

const PROFILE_TEXT = {
  uk: {
    shareBtn: 'Поділитися',
    copiedLinkBtn: 'Посилання скопійовано ✓',
    editProfileBtn: 'Редагувати профіль',
    closeEditBtn: 'Згорнути',
    settingsBtn: 'Налаштування',
    uploadPhotoLabel: 'Завантажити своє фото',
    libraryLabel: 'Або оберіть аватар із бібліотеки',
    bannerLabel: 'Банер профілю',
    statusInputLabel: 'Статус гравця',
    firstNameLabel: 'Ім’я',
    lastNameLabel: 'Прізвище',
    phoneLabel: 'Телефон',
    saveProfileBtn: 'Зберегти профіль',
    savingProfileBtn: 'Збереження...',
    achievementsTitle: 'Досягнення клубу (4)',
    achievementsSubtitle: 'Видаються автоматично за виконання правил клубу.',
    unlockedBadge: 'Отримано',
    lockedBadge: 'Не отримано',
    equipFrameBtn: 'Одягти рамку',
    equippedFrameBadge: 'Рамку одягнено',
    historyTitle: 'Історія сесій',
    historyEmpty: 'Історія завершених сесій поки порожня.',
    myTournamentsTitle: 'Мої турніри',
    myTournamentsEmpty: 'Ви ще не подавали заявок на турніри.',
    openTournamentsBtn: 'Усі турніри →',
    topUpTitle: 'Поповнення балансу (навчальна операція)',
    topUpSubtitle: 'Записується в єдиний журнал балансу клубу без платіжного шлюзу.',
    amountLabel: 'Сума поповнення (грн)',
    topUpBtn: 'Поповнити баланс',
    toppingUpBtn: 'Зарахування...',
    ledgerTitle: 'Історія балансу',
    ledgerEmpty: 'Операцій по балансу ще немає.',
    currencyUnit: 'грн',
    minutesUnit: 'хв',
  },
  en: {
    shareBtn: 'Share',
    copiedLinkBtn: 'Link Copied ✓',
    editProfileBtn: 'Edit Profile',
    closeEditBtn: 'Close',
    settingsBtn: 'Settings',
    uploadPhotoLabel: 'Upload your photo',
    libraryLabel: 'Or pick an avatar from the library',
    bannerLabel: 'Profile Banner',
    statusInputLabel: 'Player Status',
    firstNameLabel: 'First Name',
    lastNameLabel: 'Last Name',
    phoneLabel: 'Phone',
    saveProfileBtn: 'Save Profile',
    savingProfileBtn: 'Saving...',
    achievementsTitle: 'Club Achievements (4)',
    achievementsSubtitle: 'Unlocked automatically when you meet the club rules.',
    unlockedBadge: 'Unlocked',
    lockedBadge: 'Locked',
    equipFrameBtn: 'Equip Frame',
    equippedFrameBadge: 'Equipped',
    historyTitle: 'Session History',
    historyEmpty: 'No completed gaming sessions yet.',
    myTournamentsTitle: 'My Tournaments',
    myTournamentsEmpty: 'You have not applied to any tournaments yet.',
    openTournamentsBtn: 'All Tournaments →',
    topUpTitle: 'Educational Balance Top-Up',
    topUpSubtitle: 'Recorded in the shared club balance ledger without a payment gateway.',
    amountLabel: 'Top-up amount (UAH)',
    topUpBtn: 'Top Up Balance',
    toppingUpBtn: 'Processing...',
    ledgerTitle: 'Balance Ledger',
    ledgerEmpty: 'No balance transactions yet.',
    currencyUnit: 'UAH',
    minutesUnit: 'min',
  },
} as const

export function ClientCabinetView({
  locale = 'uk',
  session,
  onLogout,
  onBalanceUpdated,
  onUserUpdated,
  onNavigateTournaments,
  onNavigateSettings,
  joinedTournamentIds = [],
}: ClientCabinetViewProps) {
  const { user } = session
  const t = SHELL_LABELS[locale]
  const pt = PROFILE_TEXT[locale]

  const [custom, setCustom] = useState<ProfileCustomizationState>(() =>
    loadProfileCustomization(user.id),
  )
  const [isEditing, setIsEditing] = useState<boolean>(false)
  const [firstName, setFirstName] = useState<string>(user.firstName ?? '')
  const [lastName, setLastName] = useState<string>(user.lastName ?? '')
  const [phone, setPhone] = useState<string>(user.phone ?? '')
  const [isSavingProfile, setIsSavingProfile] = useState<boolean>(false)
  const [profileMessage, setProfileMessage] = useState<string | null>(null)
  const [profileError, setProfileError] = useState<string | null>(null)
  const [copiedShareLink, setCopiedShareLink] = useState<boolean>(false)

  const [achievements, setAchievements] = useState<AchievementDto[]>([])
  const [sessionHistory, setSessionHistory] = useState<ClientSessionHistoryItemDto[]>([])
  const [tournaments, setTournaments] = useState<TournamentDto[]>([])

  const [amountInput, setAmountInput] = useState<string>('200')
  const [isSubmittingTopUp, setIsSubmittingTopUp] = useState<boolean>(false)
  const [topUpSuccess, setTopUpSuccess] = useState<string | null>(null)
  const [topUpError, setTopUpError] = useState<string | null>(null)
  const [ledger, setLedger] = useState<BalanceLedgerEntryDto[]>([])

  useEffect(() => {
    try {
      window.localStorage.setItem(
        `${PROFILE_STORAGE_PREFIX}${user.id}`,
        JSON.stringify(custom),
      )
    } catch {
      return
    }
  }, [custom, user.id])

  useEffect(() => {
    let mounted = true
    Promise.all([
      fetchMyAchievements().catch(() => [] as AchievementDto[]),
      fetchMySessionHistory().catch(() => [] as ClientSessionHistoryItemDto[]),
      fetchMyTournaments()
        .catch(() => fetchTournaments().catch(() => [] as TournamentDto[])),
      fetchMyBalanceLedger().catch(() => [] as BalanceLedgerEntryDto[]),
    ]).then(([achList, histList, tourList, ledgerList]) => {
      if (!mounted) return
      setAchievements(achList)
      setSessionHistory(histList)
      setTournaments(tourList)
      setLedger(ledgerList)
    })
    return () => {
      mounted = false
    }
  }, [])

  const displayUsername = user.username || user.firstName || 'player'

  const myTournaments = useMemo(
    () =>
      tournaments.filter(
        (item) =>
          item.isRegistered ||
          joinedTournamentIds.includes(item.id) ||
          item.participants.some(
            (p) =>
              p.userId === user.id ||
              p.name.toLowerCase() === displayUsername.toLowerCase(),
          ),
      ),
    [displayUsername, joinedTournamentIds, tournaments, user.id],
  )

  const activeBanner =
    BANNER_PRESETS.find((b) => b.id === custom.bannerId) ?? BANNER_PRESETS[0]
  const activeFrameClass =
    FRAME_STYLES[custom.equippedFrame] ??
    (custom.equippedFrame !== 'none'
      ? 'ring-4 ring-violet-400 shadow-lg shadow-violet-500/40'
      : FRAME_STYLES.none)

  const handleShareProfile = async () => {
    const shareUrl = `${window.location.origin}/?player=${encodeURIComponent(displayUsername)}`
    try {
      await navigator.clipboard.writeText(shareUrl)
    } catch {
      const textarea = document.createElement('textarea')
      textarea.value = shareUrl
      document.body.appendChild(textarea)
      textarea.select()
      document.execCommand('copy')
      document.body.removeChild(textarea)
    }
    setCopiedShareLink(true)
    window.setTimeout(() => setCopiedShareLink(false), 2500)
  }

  const handlePhotoUpload = (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0]
    if (!file) return
    const reader = new FileReader()
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        setCustom((prev) => ({ ...prev, avatarUrl: reader.result as string }))
      }
    }
    reader.readAsDataURL(file)
  }

  const handleSaveProfile = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault()
    setProfileError(null)
    setProfileMessage(null)
    setIsSavingProfile(true)
    try {
      const res = await updateClientProfile({
        firstName,
        lastName,
        phone,
        profileStatus: custom.statusText,
      })
      onUserUpdated?.({
        firstName: res.user?.firstName ?? firstName,
        lastName: res.user?.lastName ?? lastName,
        phone: res.user?.phone ?? phone,
      })
      setProfileMessage(res.message)
      setIsEditing(false)
    } catch (err) {
      setProfileError(
        err instanceof Error ? err.message : 'Не вдалося зберегти профіль',
      )
    } finally {
      setIsSavingProfile(false)
    }
  }

  const handleEquipFrame = async (frameCode: string) => {
    setProfileError(null)
    setProfileMessage(null)
    try {
      const res = await equipAchievementFrame(frameCode)
      setCustom((prev) => ({ ...prev, equippedFrame: res.frameCode }))
      setProfileMessage(res.message)
    } catch (err) {
      setProfileError(
        err instanceof Error ? err.message : 'Не вдалося застосувати рамку',
      )
    }
  }

  const handleTopUp = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault()
    setTopUpError(null)
    setTopUpSuccess(null)
    const numericAmount = Number(amountInput)
    if (!Number.isFinite(numericAmount) || numericAmount < 10) {
      setTopUpError(
        locale === 'en' ? 'Minimum top-up amount is 10 UAH.' : 'Мінімальна сума поповнення — 10 грн.',
      )
      return
    }
    setIsSubmittingTopUp(true)
    try {
      const result = await topUpClientBalance({
        amount: numericAmount,
        method: 'картка',
      })
      const nextBalance =
        typeof result.newBalance === 'number'
          ? result.newBalance
          : Number(user.balance ?? 0) + result.addedAmount
      onBalanceUpdated?.(nextBalance)
      setTopUpSuccess(result.message)
      const updatedLedger = await fetchMyBalanceLedger().catch(() => ledger)
      setLedger(updatedLedger)
    } catch (err) {
      setTopUpError(
        err instanceof Error ? err.message : 'Помилка під час поповнення балансу',
      )
    } finally {
      setIsSubmittingTopUp(false)
    }
  }

  return (
    <section
      aria-label={t.cabinetAria}
      className="mx-auto flex w-full max-w-5xl flex-col gap-6 py-3 sm:py-6"
    >
      <div className="overflow-hidden rounded-3xl border border-zinc-800 bg-zinc-900/90 shadow-2xl">
        <div
          className={`h-28 w-full bg-gradient-to-r ${activeBanner.className} sm:h-36`}
        />

        <div className="px-6 pb-6 sm:px-8 sm:pb-8">
          <div className="-mt-12 flex flex-wrap items-end justify-between gap-4">
            <div className="flex items-end gap-4">
              <img
                src={custom.avatarUrl}
                alt={user.username}
                className={`h-24 w-24 rounded-2xl bg-zinc-950 object-cover ${activeFrameClass}`}
              />
              <div className="pb-1">
                <h1 className="text-2xl font-extrabold text-white sm:text-3xl">
                  {user.username}
                </h1>
                <p className="text-xs font-medium text-violet-300">
                  {custom.statusText}
                </p>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={handleShareProfile}
                className="cursor-pointer rounded-xl border border-violet-500/40 bg-violet-500/15 px-4 py-2 text-xs font-bold text-violet-200 transition hover:bg-violet-500/25"
              >
                {copiedShareLink ? pt.copiedLinkBtn : pt.shareBtn}
              </button>
              <button
                type="button"
                onClick={() => setIsEditing((prev) => !prev)}
                className="cursor-pointer rounded-xl border border-zinc-700 bg-zinc-800 px-4 py-2 text-xs font-semibold text-zinc-200 transition hover:bg-zinc-700"
              >
                {isEditing ? pt.closeEditBtn : pt.editProfileBtn}
              </button>
              {onNavigateSettings && (
                <button
                  type="button"
                  onClick={onNavigateSettings}
                  className="cursor-pointer rounded-xl border border-zinc-700 bg-zinc-950 px-4 py-2 text-xs font-semibold text-zinc-300 transition hover:bg-zinc-800"
                >
                  {pt.settingsBtn}
                </button>
              )}
              <button
                type="button"
                onClick={onLogout}
                className="cursor-pointer rounded-xl border border-rose-500/40 bg-rose-500/10 px-4 py-2 text-xs font-semibold text-rose-300 transition hover:bg-rose-500/20"
              >
                {t.cabinetLogoutBtn}
              </button>
            </div>
          </div>

          {profileError && (
            <div
              role="alert"
              className="mt-4 rounded-xl border border-rose-500/40 bg-rose-500/10 px-4 py-2.5 text-xs text-rose-200"
            >
              {profileError}
            </div>
          )}

          {profileMessage && (
            <div
              role="status"
              className="mt-4 rounded-xl border border-emerald-500/40 bg-emerald-500/10 px-4 py-2.5 text-xs text-emerald-200"
            >
              {localizeDynamicText(profileMessage, locale)}
            </div>
          )}

          {isEditing && (
            <form
              onSubmit={handleSaveProfile}
              className="mt-6 space-y-5 rounded-2xl border border-zinc-800 bg-zinc-950 p-5"
            >
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <div>
                  <label className="block text-xs font-semibold text-zinc-300">
                    {pt.uploadPhotoLabel}
                  </label>
                  <input
                    type="file"
                    accept="image/*"
                    onChange={handlePhotoUpload}
                    className="mt-1.5 block w-full text-xs text-zinc-300 file:mr-3 file:cursor-pointer file:rounded-lg file:border-0 file:bg-violet-600 file:px-3 file:py-1.5 file:text-xs file:font-bold file:text-white"
                  />
                </div>

                <div>
                  <div className="text-xs font-semibold text-zinc-300">
                    {pt.libraryLabel}
                  </div>
                  <div className="mt-1.5 flex items-center gap-2">
                    {AVATAR_LIBRARY.map((preset) => (
                      <button
                        key={preset.id}
                        type="button"
                        onClick={() =>
                          setCustom((prev) => ({ ...prev, avatarUrl: preset.dataUri }))
                        }
                        title={preset.label}
                        className={`cursor-pointer overflow-hidden rounded-xl border-2 transition ${
                          custom.avatarUrl === preset.dataUri
                            ? 'border-violet-400'
                            : 'border-zinc-800 hover:border-zinc-600'
                        }`}
                      >
                        <img
                          src={preset.dataUri}
                          alt={preset.label}
                          className="h-10 w-10 object-cover"
                        />
                      </button>
                    ))}
                  </div>
                </div>
              </div>

              <div>
                <div className="text-xs font-semibold text-zinc-300">
                  {pt.bannerLabel}
                </div>
                <div className="mt-1.5 flex flex-wrap gap-2">
                  {BANNER_PRESETS.map((banner) => (
                    <button
                      key={banner.id}
                      type="button"
                      onClick={() =>
                        setCustom((prev) => ({ ...prev, bannerId: banner.id }))
                      }
                      className={`cursor-pointer rounded-xl border px-3 py-1.5 text-xs font-semibold transition ${
                        custom.bannerId === banner.id
                          ? 'border-violet-400 bg-violet-500/20 text-white'
                          : 'border-zinc-800 bg-zinc-900 text-zinc-400 hover:text-white'
                      }`}
                    >
                      {banner.label}
                    </button>
                  ))}
                </div>
              </div>

              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
                <div>
                  <label className="block text-xs text-zinc-400">
                    {pt.statusInputLabel}
                  </label>
                  <input
                    type="text"
                    value={custom.statusText}
                    onChange={(e) =>
                      setCustom((prev) => ({ ...prev, statusText: e.target.value }))
                    }
                    className="mt-1 w-full rounded-xl border border-zinc-700 bg-zinc-900 px-3 py-2 text-xs text-white"
                  />
                </div>
                <div>
                  <label className="block text-xs text-zinc-400">
                    {pt.firstNameLabel}
                  </label>
                  <input
                    type="text"
                    value={firstName}
                    onChange={(e) => setFirstName(e.target.value)}
                    className="mt-1 w-full rounded-xl border border-zinc-700 bg-zinc-900 px-3 py-2 text-xs text-white"
                  />
                </div>
                <div>
                  <label className="block text-xs text-zinc-400">
                    {pt.lastNameLabel}
                  </label>
                  <input
                    type="text"
                    value={lastName}
                    onChange={(e) => setLastName(e.target.value)}
                    className="mt-1 w-full rounded-xl border border-zinc-700 bg-zinc-900 px-3 py-2 text-xs text-white"
                  />
                </div>
                <div>
                  <label className="block text-xs text-zinc-400">
                    {pt.phoneLabel}
                  </label>
                  <input
                    type="text"
                    value={phone}
                    onChange={(e) => setPhone(e.target.value)}
                    className="mt-1 w-full rounded-xl border border-zinc-700 bg-zinc-900 px-3 py-2 text-xs text-white"
                  />
                </div>
              </div>

              <button
                type="submit"
                disabled={isSavingProfile}
                className="cursor-pointer rounded-xl bg-violet-600 px-5 py-2.5 text-xs font-bold text-white transition hover:bg-violet-500 disabled:opacity-50"
              >
                {isSavingProfile ? pt.savingProfileBtn : pt.saveProfileBtn}
              </button>
            </form>
          )}

          <div className="mt-6 grid grid-cols-1 gap-4 sm:grid-cols-3">
            <div className="rounded-2xl border border-zinc-800 bg-zinc-950 p-4">
              <div className="text-xs text-zinc-500">{t.cabinetContactsLabel}</div>
              <div className="mt-1 text-sm font-medium text-zinc-200">{user.email}</div>
              <div className="mt-0.5 text-xs text-zinc-400">{user.phone || '—'}</div>
            </div>

            <div className="rounded-2xl border border-zinc-800 bg-zinc-950 p-4">
              <div className="text-xs text-zinc-500">{t.cabinetBalanceLabel}</div>
              <div className="mt-1 font-mono text-2xl font-extrabold text-emerald-400">
                {user.balance ?? 0} {pt.currencyUnit}
              </div>
            </div>

            <div className="rounded-2xl border border-zinc-800 bg-zinc-950 p-4">
              <div className="text-xs text-zinc-500">{pt.achievementsTitle}</div>
              <div className="mt-1 font-mono text-2xl font-extrabold text-amber-300">
                {achievements.filter((a) => a.unlocked).length} / 4
              </div>
            </div>
          </div>
        </div>
      </div>

      <div className="rounded-3xl border border-zinc-800 bg-zinc-900/90 p-6 shadow-xl">
        <h2 className="text-lg font-extrabold text-white">{pt.achievementsTitle}</h2>
        <p className="mt-0.5 text-xs text-zinc-400">{pt.achievementsSubtitle}</p>

        <div className="mt-4 grid grid-cols-1 gap-4 sm:grid-cols-2">
          {achievements.map((ach) => {
            const isEquipped =
              Boolean(ach.rewardFrame) && custom.equippedFrame === ach.rewardFrame
            return (
              <div
                key={ach.id}
                className={`flex flex-col justify-between rounded-2xl border p-4 ${
                  ach.unlocked
                    ? 'border-amber-500/40 bg-amber-500/10'
                    : 'border-zinc-800 bg-zinc-950 opacity-75'
                }`}
              >
                <div>
                  <div className="flex items-center justify-between gap-2">
                    <h3 className="text-sm font-bold text-white">{ach.title}</h3>
                    <span
                      className={`rounded-md px-2 py-0.5 text-[10px] font-bold uppercase ${
                        ach.unlocked
                          ? 'bg-emerald-500/20 text-emerald-300'
                          : 'bg-zinc-800 text-zinc-400'
                      }`}
                    >
                      {ach.unlocked ? pt.unlockedBadge : pt.lockedBadge}
                    </span>
                  </div>
                  <p className="mt-1 text-xs text-zinc-400">{ach.description}</p>
                </div>

                {ach.unlocked && ach.rewardFrame && (
                  <div className="mt-3 pt-2">
                    {isEquipped ? (
                      <span className="inline-block rounded-lg border border-violet-500/40 bg-violet-500/15 px-3 py-1 text-[11px] font-bold text-violet-200">
                        ✓ {pt.equippedFrameBadge}
                      </span>
                    ) : (
                      <button
                        type="button"
                        onClick={() => handleEquipFrame(ach.rewardFrame!)}
                        className="cursor-pointer rounded-lg bg-violet-600 px-3 py-1.5 text-[11px] font-bold text-white transition hover:bg-violet-500"
                      >
                        {pt.equipFrameBtn}
                      </button>
                    )}
                  </div>
                )}
              </div>
            )
          })}
        </div>
      </div>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        <div className="rounded-3xl border border-zinc-800 bg-zinc-900/90 p-6 shadow-xl lg:col-span-6">
          <h2 className="text-lg font-extrabold text-white">{pt.historyTitle}</h2>
          {sessionHistory.length === 0 ? (
            <p className="mt-3 text-xs text-zinc-400">{pt.historyEmpty}</p>
          ) : (
            <div className="mt-3 max-h-64 space-y-2.5 overflow-y-auto pr-1">
              {sessionHistory.map((item) => (
                <div
                  key={item.id}
                  className="flex items-center justify-between gap-3 rounded-xl border border-zinc-800 bg-zinc-950 px-3.5 py-2.5 text-xs"
                >
                  <div className="min-w-0">
                    <div className="font-bold text-white">
                      {item.placeName} • {localizeDynamicText(item.zoneName, locale)}
                    </div>
                    <div className="text-[11px] text-zinc-400">
                      {new Date(item.startTime).toLocaleDateString(
                        locale === 'en' ? 'en-US' : 'uk-UA',
                      )}{' '}
                      • {item.durationMinutes} {pt.minutesUnit}
                    </div>
                  </div>
                  <span className="font-mono font-bold text-emerald-400">
                    {item.totalCost} {pt.currencyUnit}
                  </span>
                </div>
              ))}
            </div>
          )}
        </div>

        <div className="rounded-3xl border border-zinc-800 bg-zinc-900/90 p-6 shadow-xl lg:col-span-6">
          <div className="flex items-center justify-between gap-2">
            <h2 className="text-lg font-extrabold text-white">
              {pt.myTournamentsTitle}
            </h2>
            {onNavigateTournaments && (
              <button
                type="button"
                onClick={onNavigateTournaments}
                className="cursor-pointer rounded-lg border border-violet-500/40 bg-violet-500/10 px-3 py-1 text-xs font-semibold text-violet-300 hover:bg-violet-500/20"
              >
                {pt.openTournamentsBtn}
              </button>
            )}
          </div>

          {myTournaments.length === 0 ? (
            <p className="mt-3 text-xs text-zinc-400">{pt.myTournamentsEmpty}</p>
          ) : (
            <div className="mt-3 space-y-2.5">
              {myTournaments.map((tour) => (
                <div
                  key={tour.id}
                  className="flex items-center justify-between gap-3 rounded-xl border border-zinc-800 bg-zinc-950 px-3.5 py-2.5 text-xs"
                >
                  <div className="min-w-0">
                    <div className="truncate font-bold text-white">{tour.title}</div>
                    <div className="text-[11px] text-zinc-400">
                      {tour.game} •{' '}
                      {new Date(tour.startTime).toLocaleDateString(
                        locale === 'en' ? 'en-US' : 'uk-UA',
                      )}
                    </div>
                  </div>
                  <span className="rounded-md border border-emerald-500/30 bg-emerald-500/10 px-2 py-0.5 text-[10px] font-bold text-emerald-300 uppercase">
                    {tour.status}
                  </span>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        <form
          onSubmit={handleTopUp}
          className="rounded-3xl border border-zinc-800 bg-zinc-900/90 p-6 shadow-xl lg:col-span-6"
        >
          <h3 className="text-base font-bold text-white">{pt.topUpTitle}</h3>
          <p className="mt-1 text-xs text-zinc-400">{pt.topUpSubtitle}</p>

          {topUpError && (
            <div
              role="alert"
              className="mt-3 rounded-xl border border-rose-500/40 bg-rose-500/10 px-3.5 py-2.5 text-xs text-rose-200"
            >
              {topUpError}
            </div>
          )}

          {topUpSuccess && (
            <div
              role="status"
              className="mt-3 rounded-xl border border-emerald-500/40 bg-emerald-500/10 px-3.5 py-2.5 text-xs text-emerald-200"
            >
              {localizeDynamicText(topUpSuccess, locale)}
            </div>
          )}

          <div className="mt-4">
            <label
              htmlFor="cabinet-topup-amount"
              className="block text-xs font-medium text-zinc-300"
            >
              {pt.amountLabel}
            </label>
            <div className="mt-2 flex flex-wrap gap-2">
              {TOP_UP_PRESETS.map((preset) => (
                <button
                  key={preset}
                  type="button"
                  onClick={() => setAmountInput(String(preset))}
                  className={`cursor-pointer rounded-lg border px-3 py-1.5 font-mono text-xs font-bold transition ${
                    Number(amountInput) === preset
                      ? 'border-violet-500 bg-violet-600 text-white'
                      : 'border-zinc-700 bg-zinc-950 text-zinc-300 hover:border-zinc-600'
                  }`}
                >
                  +{preset} {pt.currencyUnit}
                </button>
              ))}
            </div>
            <input
              id="cabinet-topup-amount"
              type="number"
              min={10}
              step={10}
              value={amountInput}
              onChange={(e) => setAmountInput(e.target.value)}
              className="mt-2.5 w-full rounded-xl border border-zinc-700 bg-zinc-950 px-3.5 py-2.5 font-mono text-sm text-white focus:border-violet-500 focus:outline-none"
            />
          </div>

          <button
            type="submit"
            disabled={isSubmittingTopUp}
            className="mt-4 w-full cursor-pointer rounded-xl bg-emerald-600 px-5 py-2.5 text-xs font-bold text-white shadow-lg shadow-emerald-600/20 transition hover:bg-emerald-500 disabled:opacity-50"
          >
            {isSubmittingTopUp ? pt.toppingUpBtn : pt.topUpBtn}
          </button>
        </form>

        <div className="rounded-3xl border border-zinc-800 bg-zinc-900/90 p-6 shadow-xl lg:col-span-6">
          <h3 className="text-base font-bold text-white">{pt.ledgerTitle}</h3>
          {ledger.length === 0 ? (
            <p className="mt-3 text-xs text-zinc-400">{pt.ledgerEmpty}</p>
          ) : (
            <div className="mt-3 max-h-64 space-y-2 overflow-y-auto pr-1">
              {ledger.map((entry) => {
                const isCredit = entry.amount >= 0
                return (
                  <div
                    key={entry.id}
                    className="flex items-center justify-between gap-3 rounded-xl border border-zinc-800 bg-zinc-950 px-3.5 py-2.5 text-xs"
                  >
                    <div className="min-w-0">
                      <div className="truncate font-semibold text-zinc-200">
                        {localizeDynamicText(entry.description, locale)}
                      </div>
                      <div className="mt-0.5 text-[11px] text-zinc-500">
                        {new Date(entry.createdAt).toLocaleString(
                          locale === 'en' ? 'en-US' : 'uk-UA',
                          {
                            day: '2-digit',
                            month: '2-digit',
                            hour: '2-digit',
                            minute: '2-digit',
                          },
                        )}
                      </div>
                    </div>
                    <span
                      className={`shrink-0 font-mono text-sm font-extrabold ${
                        isCredit ? 'text-emerald-400' : 'text-rose-400'
                      }`}
                    >
                      {isCredit ? '+' : ''}
                      {entry.amount} {pt.currencyUnit}
                    </span>
                  </div>
                )
              })}
            </div>
          )}
        </div>
      </div>
    </section>
  )
}
