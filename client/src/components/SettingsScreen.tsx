import { useEffect, useState, type FormEvent } from 'react'
import {
  changeClientPassword,
  fetchLegalStubPages,
  requestAccountDeletionStub,
  updateClientProfile,
} from '../api/tournamentsApi'
import { localizeDynamicText } from '../i18n/localizeDynamicText'
import type { ShellLocale } from '../i18n/shellLabels'
import type { AuthSession, AuthUserDto } from '../types/auth'
import type { ClientSettingsPreferences } from '../types/tournament'

interface SettingsScreenProps {
  locale?: ShellLocale
  session: AuthSession
  onNavigateProfile: () => void
  onUserUpdated?: (patch: Partial<AuthUserDto>) => void
  onLogout: () => void
}

type SettingsTabKey =
  | 'personal'
  | 'notifications'
  | 'privacy'
  | 'password'
  | 'delete-stub'
  | 'legal-stub'

const SETTINGS_STORAGE_PREFIX = 'obsidian_client_settings_'

const DEFAULT_PREFS: ClientSettingsPreferences = {
  notifyBookings: true,
  notifyOrders: true,
  notifyTournaments: true,
  notifyNextVisit: true,
  profilePublic: true,
  showAchievements: true,
  showTournaments: true,
}

function loadSettings(userId: string): ClientSettingsPreferences {
  try {
    const raw = window.localStorage.getItem(`${SETTINGS_STORAGE_PREFIX}${userId}`)
    if (raw) {
      return { ...DEFAULT_PREFS, ...(JSON.parse(raw) as Partial<ClientSettingsPreferences>) }
    }
  } catch {
    return DEFAULT_PREFS
  }
  return DEFAULT_PREFS
}

const SETTINGS_TEXT = {
  uk: {
    aria: 'Налаштування облікового запису клієнта',
    badge: 'Налаштування',
    title: 'Налаштування клієнта',
    subtitle: 'Особисті дані, внутрішні сповіщення, приватність та безпека акаунта.',
    backProfileBtn: '← До профілю',
    logoutBtn: 'Вийти з акаунта',
    tabs: {
      personal: 'Особисті дані',
      notifications: 'Сповіщення',
      privacy: 'Приватність',
      password: 'Пароль',
      'delete-stub': 'Видалення акаунта',
      'legal-stub': 'Юридичні сторінки',
    } as Record<SettingsTabKey, string>,
    firstNameLabel: 'Ім’я',
    lastNameLabel: 'Прізвище',
    phoneLabel: 'Телефон',
    emailLabel: 'Email',
    saveBtn: 'Зберегти зміни',
    savingBtn: 'Збереження...',
    notifyBookings: 'Сповіщення про бронювання та чек-ін',
    notifyOrders: 'Сповіщення про статуси замовлень із бару',
    notifyTournaments: 'Сповіщення про турніри та результати матчів',
    notifyNextVisit: 'Нагадування «Наступний візит» у застосунку',
    savedLocallyNote: 'Налаштування зберігаються автоматично.',
    profilePublic: 'Публічний профіль за посиланням «Поділитися»',
    showAchievements: 'Показувати отримані досягнення у профілі',
    showTournaments: 'Показувати історію моїх турнірів',
    currentPassLabel: 'Поточний пароль',
    newPassLabel: 'Новий пароль',
    confirmPassLabel: 'Підтвердіть новий пароль',
    passMismatchErr: 'Новий пароль і підтвердження не збігаються.',
    passShortErr: 'Новий пароль має містити щонайменше 6 символів.',
    changePassBtn: 'Оновити пароль',
    deleteStubBadge: 'Екран-заглушка',
    deleteStubTitle: 'Видалення акаунта',
    deleteStubDesc:
      'Це екран-заглушка в межах навчальної версії. Натискання кнопки нижче не видаляє ваш обліковий запис, історію сесій чи баланс.',
    deleteStubBtn: 'Запитати видалення (заглушка)',
    deleteStubConfirmed:
      'Заглушка: реальне видалення акаунта вимкнено, ваш обліковий запис залишився без змін.',
    legalStubBadge: 'Екран-заглушка',
    legalStubTitle: 'Юридичні сторінки',
    legalStubDesc:
      'Розділ «Умови використання» та «Політика конфіденційності» на цьому етапі представлений екранами-заглушками без юридичних текстів.',
    termsStubTitle: 'Умови використання (заглушка)',
    privacyStubTitle: 'Політика конфіденційності (заглушка)',
    stubPlaceholderLine: 'Контент сторінки буде додано на етапі публікації продукту.',
  },
  en: {
    aria: 'Client Account Settings',
    badge: 'Settings',
    title: 'Account Settings',
    subtitle: 'Personal info, in-app notifications, privacy, and account security.',
    backProfileBtn: '← Back to Profile',
    logoutBtn: 'Sign Out',
    tabs: {
      personal: 'Personal Info',
      notifications: 'Notifications',
      privacy: 'Privacy',
      password: 'Password',
      'delete-stub': 'Delete Account',
      'legal-stub': 'Legal Pages',
    } as Record<SettingsTabKey, string>,
    firstNameLabel: 'First Name',
    lastNameLabel: 'Last Name',
    phoneLabel: 'Phone',
    emailLabel: 'Email',
    saveBtn: 'Save Changes',
    savingBtn: 'Saving...',
    notifyBookings: 'Booking and check-in notifications',
    notifyOrders: 'Bar order status notifications',
    notifyTournaments: 'Tournament and match notifications',
    notifyNextVisit: 'In-app "Next Visit" reminder',
    savedLocallyNote: 'Preferences are saved automatically.',
    profilePublic: 'Public profile via Share link',
    showAchievements: 'Show unlocked achievements on profile',
    showTournaments: 'Show my tournaments history',
    currentPassLabel: 'Current Password',
    newPassLabel: 'New Password',
    confirmPassLabel: 'Confirm New Password',
    passMismatchErr: 'New password and confirmation do not match.',
    passShortErr: 'New password must be at least 6 characters long.',
    changePassBtn: 'Update Password',
    deleteStubBadge: 'Stub Screen',
    deleteStubTitle: 'Delete Account',
    deleteStubDesc:
      'This is a stub screen for the educational build. Clicking the button below does not delete your account, session history, or balance.',
    deleteStubBtn: 'Request Deletion (Stub)',
    deleteStubConfirmed:
      'Stub response: actual account deletion is disabled and your account was not modified.',
    legalStubBadge: 'Stub Screen',
    legalStubTitle: 'Legal Pages',
    legalStubDesc:
      'Terms of Service and Privacy Policy are placeholder stub screens without legal copy at this stage.',
    termsStubTitle: 'Terms of Service (Stub)',
    privacyStubTitle: 'Privacy Policy (Stub)',
    stubPlaceholderLine: 'Legal document content will be added prior to production release.',
  },
} as const

export function SettingsScreen({
  locale = 'uk',
  session,
  onNavigateProfile,
  onUserUpdated,
  onLogout,
}: SettingsScreenProps) {
  const { user } = session
  const t = SETTINGS_TEXT[locale]

  const [tab, setTab] = useState<SettingsTabKey>('personal')
  const [prefs, setPrefs] = useState<ClientSettingsPreferences>(() =>
    loadSettings(user.id),
  )

  const [firstName, setFirstName] = useState<string>(user.firstName ?? '')
  const [lastName, setLastName] = useState<string>(user.lastName ?? '')
  const [phone, setPhone] = useState<string>(user.phone ?? '')
  const [isSaving, setIsSaving] = useState<boolean>(false)
  const [statusMessage, setStatusMessage] = useState<string | null>(null)
  const [errorMessage, setErrorMessage] = useState<string | null>(null)

  const [currentPassword, setCurrentPassword] = useState<string>('')
  const [newPassword, setNewPassword] = useState<string>('')
  const [confirmPassword, setConfirmPassword] = useState<string>('')
  const [deleteStubNotice, setDeleteStubNotice] = useState<string | null>(null)
  const [legalPages, setLegalPages] = useState<
    Array<{ slug: string; title: string; message: string }>
  >([])

  useEffect(() => {
    let mounted = true
    fetchLegalStubPages()
      .then((pages) => {
        if (mounted) {
          setLegalPages(pages)
        }
      })
      .catch(() => {
        return
      })
    return () => {
      mounted = false
    }
  }, [])

  useEffect(() => {
    try {
      window.localStorage.setItem(
        `${SETTINGS_STORAGE_PREFIX}${user.id}`,
        JSON.stringify(prefs),
      )
    } catch {
      return
    }
  }, [prefs, user.id])

  const handleSavePersonal = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault()
    setErrorMessage(null)
    setStatusMessage(null)
    setIsSaving(true)
    try {
      const res = await updateClientProfile({ firstName, lastName, phone })
      onUserUpdated?.({
        firstName: res.user?.firstName ?? firstName,
        lastName: res.user?.lastName ?? lastName,
        phone: res.user?.phone ?? phone,
      })
      setStatusMessage(res.message)
    } catch (err) {
      setErrorMessage(
        err instanceof Error ? err.message : 'Не вдалося оновити особисті дані',
      )
    } finally {
      setIsSaving(false)
    }
  }

  const handleChangePassword = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault()
    setErrorMessage(null)
    setStatusMessage(null)
    if (newPassword.length < 6) {
      setErrorMessage(t.passShortErr)
      return
    }
    if (newPassword !== confirmPassword) {
      setErrorMessage(t.passMismatchErr)
      return
    }
    setIsSaving(true)
    try {
      const res = await changeClientPassword({ currentPassword, newPassword })
      setStatusMessage(res.message)
      setCurrentPassword('')
      setNewPassword('')
      setConfirmPassword('')
    } catch (err) {
      setErrorMessage(
        err instanceof Error ? err.message : 'Не вдалося змінити пароль',
      )
    } finally {
      setIsSaving(false)
    }
  }

  const togglePref = (key: keyof ClientSettingsPreferences) => {
    setPrefs((prev) => ({ ...prev, [key]: !prev[key] }))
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
            <p className="mt-1 text-xs text-zinc-400 sm:text-sm">{t.subtitle}</p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={onNavigateProfile}
              className="cursor-pointer rounded-xl border border-zinc-700 bg-zinc-800/80 px-4 py-2.5 text-xs font-semibold text-zinc-200 transition hover:bg-zinc-800"
            >
              {t.backProfileBtn}
            </button>
            <button
              type="button"
              onClick={onLogout}
              className="cursor-pointer rounded-xl border border-rose-500/40 bg-rose-500/10 px-4 py-2.5 text-xs font-semibold text-rose-300 transition hover:bg-rose-500/20"
            >
              {t.logoutBtn}
            </button>
          </div>
        </div>
      </div>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        <aside className="flex flex-col gap-1.5 rounded-3xl border border-zinc-800 bg-zinc-900/90 p-4 lg:col-span-4 lg:self-start">
          {(Object.keys(t.tabs) as SettingsTabKey[]).map((key) => {
            const active = tab === key
            const isDanger = key === 'delete-stub'
            return (
              <button
                key={key}
                type="button"
                onClick={() => {
                  setTab(key)
                  setErrorMessage(null)
                  setStatusMessage(null)
                }}
                className={`cursor-pointer rounded-xl px-4 py-2.5 text-left text-xs font-bold transition ${
                  active
                    ? isDanger
                      ? 'bg-rose-600/25 text-rose-200'
                      : 'bg-violet-600 text-white'
                    : isDanger
                      ? 'text-rose-300/80 hover:bg-rose-500/10'
                      : 'text-zinc-300 hover:bg-zinc-800 hover:text-white'
                }`}
              >
                {t.tabs[key]}
              </button>
            )
          })}
        </aside>

        <div className="rounded-3xl border border-zinc-800 bg-zinc-900/90 p-6 shadow-xl lg:col-span-8">
          {errorMessage && (
            <div
              role="alert"
              className="mb-4 rounded-xl border border-rose-500/40 bg-rose-500/10 px-4 py-3 text-xs text-rose-200"
            >
              {errorMessage}
            </div>
          )}

          {statusMessage && (
            <div
              role="status"
              className="mb-4 rounded-xl border border-emerald-500/40 bg-emerald-500/10 px-4 py-3 text-xs text-emerald-200"
            >
              {localizeDynamicText(statusMessage, locale)}
            </div>
          )}

          {tab === 'personal' && (
            <form onSubmit={handleSavePersonal} className="space-y-4">
              <h2 className="text-lg font-extrabold text-white">{t.tabs.personal}</h2>
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <div>
                  <label className="block text-xs text-zinc-400">{t.firstNameLabel}</label>
                  <input
                    type="text"
                    value={firstName}
                    onChange={(e) => setFirstName(e.target.value)}
                    className="mt-1.5 w-full rounded-xl border border-zinc-700 bg-zinc-950 px-3.5 py-2.5 text-sm text-white"
                  />
                </div>
                <div>
                  <label className="block text-xs text-zinc-400">{t.lastNameLabel}</label>
                  <input
                    type="text"
                    value={lastName}
                    onChange={(e) => setLastName(e.target.value)}
                    className="mt-1.5 w-full rounded-xl border border-zinc-700 bg-zinc-950 px-3.5 py-2.5 text-sm text-white"
                  />
                </div>
                <div>
                  <label className="block text-xs text-zinc-400">{t.phoneLabel}</label>
                  <input
                    type="text"
                    value={phone}
                    onChange={(e) => setPhone(e.target.value)}
                    className="mt-1.5 w-full rounded-xl border border-zinc-700 bg-zinc-950 px-3.5 py-2.5 text-sm text-white"
                  />
                </div>
                <div>
                  <label className="block text-xs text-zinc-400">{t.emailLabel}</label>
                  <input
                    type="email"
                    value={user.email}
                    disabled
                    className="mt-1.5 w-full rounded-xl border border-zinc-800 bg-zinc-950/60 px-3.5 py-2.5 text-sm text-zinc-400"
                  />
                </div>
              </div>

              <button
                type="submit"
                disabled={isSaving}
                className="cursor-pointer rounded-xl bg-violet-600 px-5 py-2.5 text-xs font-bold text-white transition hover:bg-violet-500 disabled:opacity-50"
              >
                {isSaving ? t.savingBtn : t.saveBtn}
              </button>
            </form>
          )}

          {tab === 'notifications' && (
            <div className="space-y-4">
              <h2 className="text-lg font-extrabold text-white">
                {t.tabs.notifications}
              </h2>
              {(
                [
                  ['notifyBookings', t.notifyBookings],
                  ['notifyOrders', t.notifyOrders],
                  ['notifyTournaments', t.notifyTournaments],
                  ['notifyNextVisit', t.notifyNextVisit],
                ] as Array<[keyof ClientSettingsPreferences, string]>
              ).map(([key, label]) => (
                <label
                  key={key}
                  className="flex cursor-pointer items-center justify-between gap-4 rounded-2xl border border-zinc-800 bg-zinc-950 px-4 py-3.5"
                >
                  <span className="text-xs font-semibold text-zinc-200">{label}</span>
                  <input
                    type="checkbox"
                    checked={prefs[key]}
                    onChange={() => togglePref(key)}
                    className="h-4 w-4 accent-violet-500"
                  />
                </label>
              ))}
              <p className="text-xs text-zinc-500">{t.savedLocallyNote}</p>
            </div>
          )}

          {tab === 'privacy' && (
            <div className="space-y-4">
              <h2 className="text-lg font-extrabold text-white">{t.tabs.privacy}</h2>
              {(
                [
                  ['profilePublic', t.profilePublic],
                  ['showAchievements', t.showAchievements],
                  ['showTournaments', t.showTournaments],
                ] as Array<[keyof ClientSettingsPreferences, string]>
              ).map(([key, label]) => (
                <label
                  key={key}
                  className="flex cursor-pointer items-center justify-between gap-4 rounded-2xl border border-zinc-800 bg-zinc-950 px-4 py-3.5"
                >
                  <span className="text-xs font-semibold text-zinc-200">{label}</span>
                  <input
                    type="checkbox"
                    checked={prefs[key]}
                    onChange={() => togglePref(key)}
                    className="h-4 w-4 accent-violet-500"
                  />
                </label>
              ))}
              <p className="text-xs text-zinc-500">{t.savedLocallyNote}</p>
            </div>
          )}

          {tab === 'password' && (
            <form onSubmit={handleChangePassword} className="space-y-4">
              <h2 className="text-lg font-extrabold text-white">{t.tabs.password}</h2>
              <div>
                <label className="block text-xs text-zinc-400">
                  {t.currentPassLabel}
                </label>
                <input
                  type="password"
                  value={currentPassword}
                  onChange={(e) => setCurrentPassword(e.target.value)}
                  required
                  className="mt-1.5 w-full rounded-xl border border-zinc-700 bg-zinc-950 px-3.5 py-2.5 text-sm text-white"
                />
              </div>
              <div>
                <label className="block text-xs text-zinc-400">{t.newPassLabel}</label>
                <input
                  type="password"
                  value={newPassword}
                  onChange={(e) => setNewPassword(e.target.value)}
                  required
                  className="mt-1.5 w-full rounded-xl border border-zinc-700 bg-zinc-950 px-3.5 py-2.5 text-sm text-white"
                />
              </div>
              <div>
                <label className="block text-xs text-zinc-400">
                  {t.confirmPassLabel}
                </label>
                <input
                  type="password"
                  value={confirmPassword}
                  onChange={(e) => setConfirmPassword(e.target.value)}
                  required
                  className="mt-1.5 w-full rounded-xl border border-zinc-700 bg-zinc-950 px-3.5 py-2.5 text-sm text-white"
                />
              </div>
              <button
                type="submit"
                disabled={isSaving}
                className="cursor-pointer rounded-xl bg-violet-600 px-5 py-2.5 text-xs font-bold text-white transition hover:bg-violet-500 disabled:opacity-50"
              >
                {isSaving ? t.savingBtn : t.changePassBtn}
              </button>
            </form>
          )}

          {tab === 'delete-stub' && (
            <div className="space-y-4">
              <span className="inline-block rounded-lg border border-amber-500/40 bg-amber-500/10 px-2.5 py-0.5 text-xs font-semibold text-amber-300">
                {t.deleteStubBadge}
              </span>
              <h2 className="text-lg font-extrabold text-white">
                {t.deleteStubTitle}
              </h2>
              <p className="text-xs leading-relaxed text-zinc-400">
                {t.deleteStubDesc}
              </p>

              {deleteStubNotice && (
                <div
                  role="status"
                  className="rounded-xl border border-amber-500/40 bg-amber-500/10 px-4 py-3 text-xs text-amber-200"
                >
                  {localizeDynamicText(deleteStubNotice, locale)}
                </div>
              )}

              <button
                type="button"
                onClick={() => {
                  void requestAccountDeletionStub()
                    .then((res) => setDeleteStubNotice(res.message))
                    .catch(() => setDeleteStubNotice(t.deleteStubConfirmed))
                }}
                className="cursor-pointer rounded-xl border border-rose-500/40 bg-rose-500/15 px-5 py-2.5 text-xs font-bold text-rose-200 transition hover:bg-rose-500/25"
              >
                {t.deleteStubBtn}
              </button>
            </div>
          )}

          {tab === 'legal-stub' && (
            <div className="space-y-4">
              <span className="inline-block rounded-lg border border-zinc-700 bg-zinc-800 px-2.5 py-0.5 text-xs font-semibold text-zinc-300">
                {t.legalStubBadge}
              </span>
              <h2 className="text-lg font-extrabold text-white">{t.legalStubTitle}</h2>
              <p className="text-xs leading-relaxed text-zinc-400">{t.legalStubDesc}</p>

              <div className="space-y-3 pt-2">
                {legalPages.length > 0 ? (
                  legalPages.map((page) => (
                    <div
                      key={page.slug}
                      className="rounded-2xl border border-zinc-800 bg-zinc-950 p-4"
                    >
                      <h3 className="text-sm font-bold text-white">
                        {localizeDynamicText(page.title, locale)}
                      </h3>
                      <p className="mt-1 text-xs text-zinc-500">
                        {localizeDynamicText(page.message, locale)}
                      </p>
                    </div>
                  ))
                ) : (
                  <>
                    <div className="rounded-2xl border border-zinc-800 bg-zinc-950 p-4">
                      <h3 className="text-sm font-bold text-white">{t.termsStubTitle}</h3>
                      <p className="mt-1 text-xs text-zinc-500">
                        {t.stubPlaceholderLine}
                      </p>
                    </div>
                    <div className="rounded-2xl border border-zinc-800 bg-zinc-950 p-4">
                      <h3 className="text-sm font-bold text-white">
                        {t.privacyStubTitle}
                      </h3>
                      <p className="mt-1 text-xs text-zinc-500">
                        {t.stubPlaceholderLine}
                      </p>
                    </div>
                  </>
                )}
              </div>
            </div>
          )}
        </div>
      </div>
    </section>
  )
}
