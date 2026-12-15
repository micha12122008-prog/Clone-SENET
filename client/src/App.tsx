import { useCallback, useEffect, useState } from 'react'
import { logoutClient } from './api/authApi'
import {
  NOTIFICATIONS_POLL_INTERVAL_MS,
  fetchInAppNotifications,
} from './api/barApi'
import {
  OPENAPI_FALLBACK_HEALTH,
  OPENAPI_FALLBACK_SETTINGS,
  OPENAPI_FALLBACK_TARIFFS,
  OPENAPI_FALLBACK_ZONES,
  fetchOpenApiSkeleton,
} from './api/openapiClient'
import { BarMenuScreen } from './components/BarMenuScreen'
import { BookingWizardScreen } from './components/BookingWizardScreen'
import { CatalogScreen } from './components/CatalogScreen'
import { ClientCabinetView } from './components/ClientCabinetView'
import { HomeScreen } from './components/HomeScreen'
import { LiveSessionScreen } from './components/LiveSessionScreen'
import { LoginScreen } from './components/LoginScreen'
import { NotificationsCenterScreen } from './components/NotificationsCenterScreen'
import { OnboardingScreen } from './components/OnboardingScreen'
import { OpenApiStubView } from './components/OpenApiStubView'
import { OtpScreen } from './components/OtpScreen'
import { PasswordResetScreen } from './components/PasswordResetScreen'
import { RegisterScreen } from './components/RegisterScreen'
import { SettingsScreen } from './components/SettingsScreen'
import { SplashScreen } from './components/SplashScreen'
import { TournamentsScreen } from './components/TournamentsScreen'
import { localizeDynamicText } from './i18n/localizeDynamicText'
import { SHELL_LABELS, type ShellLocale } from './i18n/shellLabels'
import type { AuthSession, AuthUserDto, DevOtpResult } from './types/auth'
import type { OpenApiSkeletonState } from './types/openapi'

type ClientScreenView =
  | 'home'
  | 'catalog'
  | 'tournaments'
  | 'booking'
  | 'session'
  | 'menu'
  | 'notifications'
  | 'settings'
  | 'splash'
  | 'onboarding'
  | 'login'
  | 'register'
  | 'otp'
  | 'password-reset'
  | 'cabinet'
  | 'openapi'

export function App() {
  const [activeView, setActiveView] = useState<ClientScreenView>('home')
  const [shellLocale, setShellLocale] = useState<ShellLocale>('uk')
  const [isLoadingApi, setIsLoadingApi] = useState<boolean>(true)
  const [apiState, setApiState] = useState<OpenApiSkeletonState>(() => ({
    source: 'openapi-stub',
    baseUrl: (import.meta.env.VITE_API_URL as string | undefined) ?? 'http://localhost:5000/api',
    health: OPENAPI_FALLBACK_HEALTH,
    settings: OPENAPI_FALLBACK_SETTINGS,
    zones: OPENAPI_FALLBACK_ZONES,
    tariffs: OPENAPI_FALLBACK_TARIFFS,
    loadedAt: new Date().toLocaleTimeString('uk-UA'),
  }))

  const [authSession, setAuthSession] = useState<AuthSession | null>(null)
  const [pendingOtp, setPendingOtp] = useState<DevOtpResult | null>(null)
  const [pendingRegisteredUser, setPendingRegisteredUser] = useState<AuthUserDto | undefined>(
    undefined,
  )
  const [pendingPassword, setPendingPassword] = useState<string | undefined>(undefined)
  const [loginIdentifier, setLoginIdentifier] = useState<string>('')
  const [loginNotice, setLoginNotice] = useState<string | null>(null)
  const [bookingZoneId, setBookingZoneId] = useState<string | null>(null)
  const [bookingPlaceId, setBookingPlaceId] = useState<string | null>(null)
  const [unreadNotificationsCount, setUnreadNotificationsCount] = useState<number>(0)
  const [joinedTournamentIds, setJoinedTournamentIds] = useState<string[]>([])

  const loadSkeletonData = useCallback(async () => {
    setIsLoadingApi(true)
    const state = await fetchOpenApiSkeleton()
    setApiState(state)
    setIsLoadingApi(false)
  }, [])

  useEffect(() => {
    let mounted = true
    fetchOpenApiSkeleton().then((state) => {
      if (mounted) {
        setApiState(state)
        setIsLoadingApi(false)
      }
    })
    return () => {
      mounted = false
    }
  }, [])

  useEffect(() => {
    if (!authSession) {
      return
    }
    let mounted = true
    const syncUnread = () => {
      fetchInAppNotifications()
        .then((feed) => {
          if (mounted) {
            setUnreadNotificationsCount(feed.unreadCount)
          }
        })
        .catch(() => {
          return
        })
    }
    syncUnread()
    const timer = window.setInterval(syncUnread, NOTIFICATIONS_POLL_INTERVAL_MS)
    return () => {
      mounted = false
      window.clearInterval(timer)
    }
  }, [authSession])

  const labels = SHELL_LABELS[shellLocale]

  const handleLogout = async () => {
    await logoutClient()
    setAuthSession(null)
    setUnreadNotificationsCount(0)
    setLoginNotice(labels.logoutNotice)
    setActiveView('login')
  }

  const authRequiredNotice =
    shellLocale === 'en'
      ? 'Sign in or register to book seats, view your live session, and manage your balance.'
      : 'Увійдіть або зареєструйтеся, щоб бронювати місця, переглядати активну сесію та керувати балансом.'

  const handleOpenBookingWizard = (zoneId?: string, placeId?: string) => {
    if (!authSession) {
      setLoginNotice(authRequiredNotice)
      setActiveView('login')
      return
    }
    setBookingZoneId(zoneId ?? null)
    setBookingPlaceId(placeId ?? null)
    setActiveView('booking')
  }

  const handleOpenLiveSession = () => {
    if (!authSession) {
      setLoginNotice(authRequiredNotice)
      setActiveView('login')
      return
    }
    setActiveView('session')
  }

  const handleOpenBarMenu = () => {
    if (!authSession) {
      setLoginNotice(authRequiredNotice)
      setActiveView('login')
      return
    }
    setActiveView('menu')
  }

  const handleOpenNotifications = () => {
    if (!authSession) {
      setLoginNotice(authRequiredNotice)
      setActiveView('login')
      return
    }
    setActiveView('notifications')
  }

  const handleOpenSettings = () => {
    if (!authSession) {
      setLoginNotice(authRequiredNotice)
      setActiveView('login')
      return
    }
    setActiveView('settings')
  }

  return (
    <div className="flex min-h-svh flex-col bg-zinc-950 text-zinc-100">
      <header className="sticky top-0 z-30 border-b border-zinc-800/90 bg-zinc-950/90 backdrop-blur-md">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-3 px-4 py-3 sm:px-6">
          <button
            type="button"
            onClick={() => setActiveView('home')}
            className="flex cursor-pointer items-center gap-3 text-left"
          >
            <div className="flex h-9 w-9 items-center justify-center rounded-xl border border-violet-500/40 bg-violet-500/15 font-mono text-sm font-extrabold text-violet-300">
              OB
            </div>
            <div>
              <div className="flex items-center gap-2">
                <span className="text-sm font-bold tracking-wide text-white">
                  OBSIDIAN PC CLUB
                </span>
                <span className="hidden rounded-md border border-zinc-700 bg-zinc-900 px-2 py-0.5 text-[11px] font-medium text-zinc-300 sm:inline-block">
                  {labels.appBadge}
                </span>
              </div>
              <div className="text-[11px] text-zinc-400">{labels.weekBadge}</div>
            </div>
          </button>

          <nav aria-label="Navigation" className="flex flex-wrap items-center gap-1.5">
            <button
              type="button"
              onClick={() => setActiveView('home')}
              className={`cursor-pointer rounded-xl px-3 py-2 text-xs font-semibold transition ${
                activeView === 'home'
                  ? 'bg-violet-600 text-white shadow-sm shadow-violet-600/30'
                  : 'text-zinc-300 hover:bg-zinc-900 hover:text-white'
              }`}
            >
              {labels.navHome}
            </button>

            <button
              type="button"
              onClick={() => setActiveView('catalog')}
              className={`cursor-pointer rounded-xl px-3 py-2 text-xs font-semibold transition ${
                activeView === 'catalog'
                  ? 'bg-violet-600 text-white shadow-sm shadow-violet-600/30'
                  : 'text-zinc-300 hover:bg-zinc-900 hover:text-white'
              }`}
            >
              {labels.navCatalog}
            </button>

            <button
              type="button"
              onClick={() => setActiveView('tournaments')}
              className={`cursor-pointer rounded-xl px-3 py-2 text-xs font-semibold transition ${
                activeView === 'tournaments'
                  ? 'bg-violet-600 text-white shadow-sm shadow-violet-600/30'
                  : 'text-zinc-300 hover:bg-zinc-900 hover:text-white'
              }`}
            >
              {labels.navTournaments}
            </button>

            {authSession && (
              <>
                <button
                  type="button"
                  onClick={() => handleOpenBookingWizard()}
                  className={`cursor-pointer rounded-xl px-3 py-2 text-xs font-semibold transition ${
                    activeView === 'booking'
                      ? 'bg-violet-600 text-white shadow-sm shadow-violet-600/30'
                      : 'text-zinc-300 hover:bg-zinc-900 hover:text-white'
                  }`}
                >
                  {labels.navBooking}
                </button>

                <button
                  type="button"
                  onClick={handleOpenLiveSession}
                  className={`cursor-pointer rounded-xl px-3 py-2 text-xs font-semibold transition ${
                    activeView === 'session'
                      ? 'bg-emerald-600 text-white shadow-sm shadow-emerald-600/30'
                      : 'text-zinc-300 hover:bg-zinc-900 hover:text-white'
                  }`}
                >
                  {labels.navSession}
                </button>

                <button
                  type="button"
                  onClick={handleOpenBarMenu}
                  className={`cursor-pointer rounded-xl px-3 py-2 text-xs font-semibold transition ${
                    activeView === 'menu'
                      ? 'bg-violet-600 text-white shadow-sm shadow-violet-600/30'
                      : 'text-zinc-300 hover:bg-zinc-900 hover:text-white'
                  }`}
                >
                  {labels.navMenu}
                </button>

                <button
                  type="button"
                  onClick={handleOpenNotifications}
                  className={`inline-flex cursor-pointer items-center gap-1.5 rounded-xl px-3 py-2 text-xs font-semibold transition ${
                    activeView === 'notifications'
                      ? 'bg-violet-600 text-white shadow-sm shadow-violet-600/30'
                      : 'text-zinc-300 hover:bg-zinc-900 hover:text-white'
                  }`}
                >
                  <span>{labels.navNotifications}</span>
                  {unreadNotificationsCount > 0 && (
                    <span className="rounded-full bg-rose-500 px-1.5 py-0.5 font-mono text-[10px] font-bold text-white">
                      {unreadNotificationsCount}
                    </span>
                  )}
                </button>
              </>
            )}

            <button
              type="button"
              onClick={() => setActiveView('splash')}
              className={`cursor-pointer rounded-xl px-3 py-2 text-xs font-semibold transition ${
                activeView === 'splash'
                  ? 'bg-violet-600 text-white shadow-sm shadow-violet-600/30'
                  : 'text-zinc-300 hover:bg-zinc-900 hover:text-white'
              }`}
            >
              {labels.navSplash}
            </button>

            <button
              type="button"
              onClick={() => setActiveView('onboarding')}
              className={`cursor-pointer rounded-xl px-3 py-2 text-xs font-semibold transition ${
                activeView === 'onboarding'
                  ? 'bg-violet-600 text-white shadow-sm shadow-violet-600/30'
                  : 'text-zinc-300 hover:bg-zinc-900 hover:text-white'
              }`}
            >
              {labels.navOnboarding}
            </button>

            <button
              type="button"
              onClick={() => {
                setLoginNotice(null)
                setActiveView('login')
              }}
              className={`cursor-pointer rounded-xl px-3 py-2 text-xs font-semibold transition ${
                activeView === 'login' || activeView === 'password-reset'
                  ? 'bg-violet-600 text-white shadow-sm shadow-violet-600/30'
                  : 'text-zinc-300 hover:bg-zinc-900 hover:text-white'
              }`}
            >
              {labels.navLogin}
            </button>

            <button
              type="button"
              onClick={() => setActiveView('register')}
              className={`cursor-pointer rounded-xl px-3 py-2 text-xs font-semibold transition ${
                activeView === 'register' || activeView === 'otp'
                  ? 'bg-violet-600 text-white shadow-sm shadow-violet-600/30'
                  : 'text-zinc-300 hover:bg-zinc-900 hover:text-white'
              }`}
            >
              {labels.navRegister}
            </button>

            {authSession && (
              <>
                <button
                  type="button"
                  onClick={() => setActiveView('cabinet')}
                  className={`cursor-pointer rounded-xl px-3 py-2 text-xs font-semibold transition ${
                    activeView === 'cabinet'
                      ? 'bg-emerald-600 text-white shadow-sm shadow-emerald-600/30'
                      : 'border border-emerald-500/40 bg-emerald-500/10 text-emerald-300 hover:bg-emerald-500/20'
                  }`}
                >
                  {labels.navCabinet}
                </button>

                <button
                  type="button"
                  onClick={handleOpenSettings}
                  className={`cursor-pointer rounded-xl px-3 py-2 text-xs font-semibold transition ${
                    activeView === 'settings'
                      ? 'bg-violet-600 text-white shadow-sm shadow-violet-600/30'
                      : 'text-zinc-300 hover:bg-zinc-900 hover:text-white'
                  }`}
                >
                  {labels.navSettings}
                </button>
              </>
            )}

            <button
              type="button"
              onClick={() => setActiveView('openapi')}
              className={`cursor-pointer rounded-xl px-3 py-2 text-xs font-semibold transition ${
                activeView === 'openapi'
                  ? 'bg-violet-600 text-white shadow-sm shadow-violet-600/30'
                  : 'text-zinc-300 hover:bg-zinc-900 hover:text-white'
              }`}
            >
              {labels.navApiContract}
            </button>
          </nav>

          <div className="flex items-center gap-3">
            <div className="hidden items-center gap-2 rounded-xl border border-zinc-800 bg-zinc-900/90 px-3 py-1.5 text-xs md:flex">
              <span
                className={`h-2 w-2 rounded-full ${
                  apiState.source === 'live-api' ? 'bg-emerald-400' : 'bg-amber-400'
                }`}
              />
              <span className="text-zinc-400">{labels.apiStatusLabel}:</span>
              <span className="font-medium text-zinc-200">
                {apiState.source === 'live-api' ? labels.apiConnected : labels.apiStubFallback}
              </span>
            </div>

            <div
              className="flex items-center gap-1 rounded-xl border border-zinc-800 bg-zinc-900 p-1"
              title={labels.langSwitchHint}
            >
              <span className="hidden px-2 text-[11px] text-zinc-400 lg:inline">
                {labels.langSwitchHint}:
              </span>
              <button
                type="button"
                onClick={() => setShellLocale('uk')}
                aria-pressed={shellLocale === 'uk'}
                className={`cursor-pointer rounded-lg px-2.5 py-1 text-xs font-bold transition ${
                  shellLocale === 'uk'
                    ? 'bg-violet-600 text-white'
                    : 'text-zinc-400 hover:text-zinc-200'
                }`}
              >
                UA
              </button>
              <button
                type="button"
                onClick={() => setShellLocale('en')}
                aria-pressed={shellLocale === 'en'}
                className={`cursor-pointer rounded-lg px-2.5 py-1 text-xs font-bold transition ${
                  shellLocale === 'en'
                    ? 'bg-violet-600 text-white'
                    : 'text-zinc-400 hover:text-zinc-200'
                }`}
              >
                EN
              </button>
            </div>
          </div>
        </div>
      </header>

      <main className="mx-auto flex w-full max-w-6xl flex-1 flex-col justify-center px-4 py-4 sm:px-6">
        {activeView === 'home' && (
          <HomeScreen
            locale={shellLocale}
            session={authSession}
            onNavigateCatalog={() => setActiveView('catalog')}
            onNavigateBooking={() => handleOpenBookingWizard()}
            onNavigateSession={handleOpenLiveSession}
            onNavigateCabinet={() => setActiveView('cabinet')}
            onNavigateLogin={() => setActiveView('login')}
            onNavigateRegister={() => setActiveView('register')}
          />
        )}

        {activeView === 'catalog' && (
          <CatalogScreen
            locale={shellLocale}
            isAuthenticated={Boolean(authSession)}
            onBackToHome={() => setActiveView('home')}
            onBookPlace={(zoneId, placeId) => handleOpenBookingWizard(zoneId, placeId)}
          />
        )}

        {activeView === 'tournaments' && (
          <TournamentsScreen
            locale={shellLocale}
            session={authSession}
            onNavigateHome={() => setActiveView('home')}
            onNavigateProfile={() => setActiveView('cabinet')}
            onRequireLogin={() => {
              setLoginNotice(authRequiredNotice)
              setActiveView('login')
            }}
            onBalanceDelta={(delta) =>
              setAuthSession((prev) =>
                prev
                  ? {
                      ...prev,
                      user: {
                        ...prev.user,
                        balance: Math.max(0, Number(prev.user.balance ?? 0) + delta),
                      },
                    }
                  : prev,
              )
            }
            onTournamentJoined={(tournamentId) =>
              setJoinedTournamentIds((prev) =>
                prev.includes(tournamentId) ? prev : [...prev, tournamentId],
              )
            }
            joinedTournamentIds={joinedTournamentIds}
          />
        )}

        {activeView === 'booking' && authSession && (
          <BookingWizardScreen
            locale={shellLocale}
            session={authSession}
            initialZoneId={bookingZoneId}
            initialPlaceId={bookingPlaceId}
            onBackToHome={() => setActiveView('home')}
            onOpenCatalog={() => setActiveView('catalog')}
            onBalanceDelta={(delta) =>
              setAuthSession((prev) =>
                prev
                  ? {
                      ...prev,
                      user: {
                        ...prev.user,
                        balance: Math.max(0, Number(prev.user.balance ?? 0) + delta),
                      },
                    }
                  : prev,
              )
            }
          />
        )}

        {activeView === 'session' && authSession && (
          <LiveSessionScreen
            locale={shellLocale}
            session={authSession}
            onNavigateHome={() => setActiveView('home')}
            onNavigateCatalog={() => setActiveView('catalog')}
            onNavigateBooking={() => handleOpenBookingWizard()}
            onNavigateMenu={handleOpenBarMenu}
          />
        )}

        {activeView === 'menu' && authSession && (
          <BarMenuScreen
            locale={shellLocale}
            session={authSession}
            onNavigateSession={handleOpenLiveSession}
            onNavigateNotifications={handleOpenNotifications}
            onBalanceDelta={(delta) =>
              setAuthSession((prev) =>
                prev
                  ? {
                      ...prev,
                      user: {
                        ...prev.user,
                        balance: Math.max(0, Number(prev.user.balance ?? 0) + delta),
                      },
                    }
                  : prev,
              )
            }
          />
        )}

        {activeView === 'notifications' && authSession && (
          <NotificationsCenterScreen
            locale={shellLocale}
            onNavigateHome={() => setActiveView('home')}
            onNavigateMenu={handleOpenBarMenu}
            onUnreadCountChange={setUnreadNotificationsCount}
          />
        )}

        {activeView === 'splash' && (
          <SplashScreen
            locale={shellLocale}
            apiState={apiState}
            isLoadingApi={isLoadingApi}
            onStartOnboarding={() => setActiveView('onboarding')}
            onOpenApiContract={() => setActiveView('login')}
          />
        )}

        {activeView === 'onboarding' && (
          <OnboardingScreen
            locale={shellLocale}
            apiState={apiState}
            onFinishOnboarding={() => setActiveView('register')}
            onBackToSplash={() => setActiveView('splash')}
          />
        )}

        {activeView === 'login' && (
          <LoginScreen
            locale={shellLocale}
            initialIdentifier={loginIdentifier}
            noticeMessage={loginNotice}
            onLoggedIn={(session) => {
              setAuthSession(session)
              setLoginNotice(null)
              setActiveView('home')
            }}
            onSwitchToRegister={() => {
              setLoginNotice(null)
              setActiveView('register')
            }}
            onForgotPassword={(currentLogin) => {
              setLoginIdentifier(currentLogin)
              setLoginNotice(null)
              setActiveView('password-reset')
            }}
          />
        )}

        {activeView === 'register' && (
          <RegisterScreen
            locale={shellLocale}
            onRegistered={({ user, otp, password }) => {
              setPendingRegisteredUser(user)
              setPendingOtp(otp)
              setPendingPassword(password)
              setActiveView('otp')
            }}
            onSwitchToLogin={() => {
              setLoginNotice(null)
              setActiveView('login')
            }}
          />
        )}

        {activeView === 'otp' && pendingOtp && (
          <OtpScreen
            locale={shellLocale}
            initialOtp={pendingOtp}
            registeredUser={pendingRegisteredUser}
            pendingPassword={pendingPassword}
            onVerified={(session) => {
              setAuthSession(session)
              setActiveView('home')
            }}
            onBackToRegister={() => setActiveView('register')}
          />
        )}

        {activeView === 'password-reset' && (
          <PasswordResetScreen
            locale={shellLocale}
            initialTarget={loginIdentifier}
            onResetCompleted={(target, message) => {
              setLoginIdentifier(target)
              setLoginNotice(message)
              setActiveView('login')
            }}
            onBackToLogin={() => setActiveView('login')}
          />
        )}

        {activeView === 'cabinet' && authSession && (
          <ClientCabinetView
            locale={shellLocale}
            session={authSession}
            onLogout={handleLogout}
            onBalanceUpdated={(newBalance) =>
              setAuthSession((prev) =>
                prev ? { ...prev, user: { ...prev.user, balance: newBalance } } : prev,
              )
            }
            onUserUpdated={(patch) =>
              setAuthSession((prev) =>
                prev ? { ...prev, user: { ...prev.user, ...patch } } : prev,
              )
            }
            onNavigateTournaments={() => setActiveView('tournaments')}
            onNavigateSettings={handleOpenSettings}
            joinedTournamentIds={joinedTournamentIds}
          />
        )}

        {activeView === 'settings' && authSession && (
          <SettingsScreen
            locale={shellLocale}
            session={authSession}
            onNavigateProfile={() => setActiveView('cabinet')}
            onUserUpdated={(patch) =>
              setAuthSession((prev) =>
                prev ? { ...prev, user: { ...prev.user, ...patch } } : prev,
              )
            }
            onLogout={handleLogout}
          />
        )}

        {activeView === 'openapi' && (
          <OpenApiStubView
            locale={shellLocale}
            apiState={apiState}
            isLoadingApi={isLoadingApi}
            onRefreshApi={loadSkeletonData}
            onGoToSplash={() => setActiveView('splash')}
            onGoToOnboarding={() => setActiveView('onboarding')}
          />
        )}
      </main>

      <footer className="border-t border-zinc-800/80 bg-zinc-950/90">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-2 px-4 py-3 text-xs text-zinc-400 sm:px-6">
          <div>{labels.footerShellNote}</div>
          <div className="flex flex-wrap items-center gap-4">
            <span>
              {labels.workingHoursLabel}:{' '}
              <strong className="text-zinc-200">
                {localizeDynamicText(apiState.settings.workingHours, shellLocale)}
              </strong>
            </span>
            <span>
              {labels.freePlacesLabel}:{' '}
              <strong className="text-emerald-400">{apiState.settings.availablePcsCount}</strong>
            </span>
            <a
              href="http://localhost:5000/api/docs"
              target="_blank"
              rel="noreferrer"
              className="font-medium text-violet-400 hover:text-violet-300 hover:underline"
            >
              {labels.swaggerDocsLabel} ↗
            </a>
          </div>
        </div>
      </footer>
    </div>
  )
}

export default App
