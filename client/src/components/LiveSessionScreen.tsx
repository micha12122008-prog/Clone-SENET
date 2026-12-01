import { useCallback, useEffect, useRef, useState, type FormEvent } from 'react'
import { fetchClientBookings } from '../api/bookingsApi'
import {
  SESSION_POLL_INTERVAL_MS,
  fetchMyActiveSession,
  stopClientSession,
  submitSessionReview,
  subscribeToSessionEvents,
} from '../api/sessionsApi'
import { localizeDynamicText } from '../i18n/localizeDynamicText'
import type { ShellLocale } from '../i18n/shellLabels'
import type { AuthSession } from '../types/auth'
import type { ClientBookingRecord } from '../types/booking'
import type { LiveSessionDto, StopSessionResultDto } from '../types/session'

interface LiveSessionScreenProps {
  locale?: ShellLocale
  session: AuthSession | null
  onNavigateHome: () => void
  onNavigateCatalog: () => void
  onNavigateBooking: () => void
}

function formatCountdownHms(totalSeconds: number): string {
  const safe = Math.max(0, totalSeconds)
  const hours = Math.floor(safe / 3600)
  const minutes = Math.floor((safe % 3600) / 60)
  const seconds = safe % 60

  if (hours > 0) {
    return `${String(hours).padStart(2, '0')}:${String(minutes).padStart(2, '0')}:${String(seconds).padStart(2, '0')}`
  }
  return `${String(minutes).padStart(2, '0')}:${String(seconds).padStart(2, '0')}`
}

const STAR_VALUES = [1, 2, 3, 4, 5] as const

const SESSION_SCREEN_TEXT = {
  uk: {
    aria: 'Екран живої ігрової сесії клієнта',
    badge: 'Жива сесія',
    title: 'Ваша ігрова сесія',
    subtitle:
      'Таймер, статус станції та вартість оновлюються автоматично в реальному часі без перезавантаження сторінки.',
    backHomeBtn: '← На головну',
    openCatalogBtn: 'Каталог місць',
    statusActive: 'Активна сесія',
    statusPaused: 'Сесія на паузі',
    pausedFreezeHint:
      'Сесію тимчасово призупинено: відлік часу та нарахування вартості заморожені.',
    seatNumberLabel: 'Номер місця та станція',
    seatPrefix: 'Місце №',
    hallZoneLabel: 'Зал / Ігрова зона',
    startTimeLabel: 'Час старту',
    tariffLabel: 'Тариф',
    countdownLabel: 'Залишилось до кінця',
    elapsedLabel: 'Тривалість гри',
    currentCostLabel: 'Поточна вартість',
    minutesUnit: 'хв',
    currencyUnit: 'грн',
    orderMoreBtn: 'Замовити ще',
    orderMoreSoonBadge: 'Скоро',
    orderMoreStubNotice:
      'Замовлення напоїв і снеків до ігрового місця стане доступним у розділі бару.',
    stopEarlyBtn: 'Завершити сесію раніше',
    confirmModalTitle: 'Завершити сесію раніше?',
    confirmModalDesc:
      'Ігрове місце буде одразу звільнено, а кошти за фактичний час гри списано з рахунку.',
    confirmStopYesBtn: 'Підтвердити завершення',
    confirmStopStoppingBtn: 'Завершення сесії...',
    confirmStopCancelBtn: 'Продовжити гру',
    finishedBadge: 'Сесію завершено • Місце звільнено',
    finishedTitle: 'Дякуємо за гру в OBSIDIAN PC CLUB!',
    finishedSeatFreed: (seat: string) => `Станцію ${seat} звільнено.`,
    finalDurationLabel: 'Фактичний час',
    finalChargedLabel: 'Списано за сесію',
    reviewTitle: 'Оцініть ваш візит',
    reviewSubtitle: 'Оберіть оцінку від 1 до 5 зірок та поділіться враженнями від залу й ПК.',
    reviewCommentLabel: 'Коментар (необов’язково)',
    reviewCommentPlaceholder: 'Як працював ПК, монітор та периферія?',
    submitReviewBtn: 'Надіслати оцінку',
    submittingReviewBtn: 'Надсилання...',
    dismissReviewBtn: 'Закрити',
    reviewSubmittedTitle: 'Оцінку збережено!',
    noActiveSessionTitle: 'Зараз немає активної ігрової сесії',
    noActiveSessionDesc:
      'Щойно адміністратор запустить вашу сесію з броні або із залу, таймер з’явиться тут автоматично.',
    upcomingBookingBadge: 'Найближча підтверджена бронь',
    upcomingBookingTitle: 'Ваша бронь очікує на старт сесії',
    upcomingBookingDesc:
      'Сесія ще не розпочалася — покажіть QR-код адміністратору на ресепшені перед початком, щоб запустити таймер.',
    upcomingTimeLabel: 'Час бронювання',
    upcomingStartsInLabel: 'До початку',
    bookSeatBtn: 'Забронювати місце →',
    loadingText: 'Синхронізація стану сесії...',
  },
  en: {
    aria: 'Client Live Gaming Session Screen',
    badge: 'Live Session',
    title: 'Your Gaming Session',
    subtitle:
      'Countdown timer, station state, and accrued cost update automatically in real time without reloading the page.',
    backHomeBtn: '← Back to Home',
    openCatalogBtn: 'Seats Catalog',
    statusActive: 'Active Session',
    statusPaused: 'Session Paused',
    pausedFreezeHint:
      'Session is currently paused: remaining time countdown and cost accrual are frozen.',
    seatNumberLabel: 'Seat Number & Station',
    seatPrefix: 'Seat #',
    hallZoneLabel: 'Hall / Gaming Zone',
    startTimeLabel: 'Start Time',
    tariffLabel: 'Tariff Plan',
    countdownLabel: 'Time Remaining',
    elapsedLabel: 'Elapsed Time',
    currentCostLabel: 'Current Cost',
    minutesUnit: 'min',
    currencyUnit: 'UAH',
    orderMoreBtn: 'Order More',
    orderMoreSoonBadge: 'Soon',
    orderMoreStubNotice:
      'Ordering drinks and snacks right to your station will open with the club bar menu.',
    stopEarlyBtn: 'End Session Early',
    confirmModalTitle: 'End session early?',
    confirmModalDesc:
      'Your gaming seat will be released immediately and the final session charge will be recorded.',
    confirmStopYesBtn: 'Confirm & End Session',
    confirmStopStoppingBtn: 'Ending session...',
    confirmStopCancelBtn: 'Keep Playing',
    finishedBadge: 'Session Ended • Seat Released',
    finishedTitle: 'Thanks for playing at OBSIDIAN PC CLUB!',
    finishedSeatFreed: (seat: string) => `Station ${seat} is now free.`,
    finalDurationLabel: 'Session Duration',
    finalChargedLabel: 'Total Charged',
    reviewTitle: 'Rate Your Visit',
    reviewSubtitle: 'Select 1 to 5 stars and share your feedback on the hall and hardware.',
    reviewCommentLabel: 'Comment (optional)',
    reviewCommentPlaceholder: 'How was the PC, monitor, and peripherals?',
    submitReviewBtn: 'Submit Rating',
    submittingReviewBtn: 'Submitting...',
    dismissReviewBtn: 'Close',
    reviewSubmittedTitle: 'Thank you for your rating!',
    noActiveSessionTitle: 'No active gaming session right now',
    noActiveSessionDesc:
      'As soon as the administrator starts your session from a booking or in the hall, your live timer will appear here automatically.',
    upcomingBookingBadge: 'Upcoming Confirmed Booking',
    upcomingBookingTitle: 'Your booking is waiting for session start',
    upcomingBookingDesc:
      'The session has not started yet — show your QR code at the reception desk before start time to launch the timer.',
    upcomingTimeLabel: 'Booked Window',
    upcomingStartsInLabel: 'Starts In',
    bookSeatBtn: 'Book a Seat →',
    loadingText: 'Synchronizing session state...',
  },
} as const

function buildPreviewSession(
  booking: ClientBookingRecord | null,
  startedAtMs: number,
): LiveSessionDto {
  const nowMs = Date.now()
  const elapsedSec = Math.max(0, Math.floor((nowMs - startedAtMs) / 1000))
  const totalDurationSec = booking
    ? Math.max(
        30 * 60,
        Math.round(
          (new Date(booking.endTime).getTime() -
            new Date(booking.startTime).getTime()) /
            1000,
        ),
      )
    : 60 * 60
  const remainingSeconds = Math.max(0, totalDurationSec - elapsedSec)
  const seatName = booking?.computerName || 'VIP-01'
  const seatNumberMatch = seatName.match(/\d+/)

  return {
    id: booking ? `preview-${booking.id}` : 'preview-session-demo',
    placeId: booking ? `preview-place-${booking.id}` : 'preview-place-1',
    placeNumber: seatNumberMatch ? Number(seatNumberMatch[0]) : 1,
    placeName: seatName,
    zoneName: booking?.zoneName || 'VIP OLED 240Hz',
    tariffName: booking?.tariffName || 'Погодинний VIP',
    startTime: new Date(startedAtMs).toISOString(),
    plannedEndTime: new Date(startedAtMs + totalDurationSec * 1000).toISOString(),
    pausedAt: null,
    pausedDurationSec: 0,
    durationMinutes: Math.max(1, Math.floor(elapsedSec / 60)),
    remainingSeconds,
    currentCost: booking?.totalAmount ?? 110,
    isPaused: false,
    status: 'ACTIVE',
    syncedAtMs: nowMs,
  }
}

export function LiveSessionScreen({
  locale = 'uk',
  session,
  onNavigateHome,
  onNavigateCatalog,
  onNavigateBooking,
}: LiveSessionScreenProps) {
  const t = SESSION_SCREEN_TEXT[locale]
  const username = session?.user.username
  const userId = session?.user.id

  const [liveSession, setLiveSession] = useState<LiveSessionDto | null>(null)
  const [upcomingBooking, setUpcomingBooking] = useState<ClientBookingRecord | null>(
    null,
  )
  const [isLoading, setIsLoading] = useState<boolean>(true)
  const [nowTickMs, setNowTickMs] = useState<number>(() => Date.now())

  const [showOrderStubInfo, setShowOrderStubInfo] = useState<boolean>(false)
  const [isConfirmingStop, setIsConfirmingStop] = useState<boolean>(false)
  const [isStopping, setIsStopping] = useState<boolean>(false)

  const [finishedSummary, setFinishedSummary] = useState<StopSessionResultDto | null>(
    null,
  )
  const [rating, setRating] = useState<number>(5)
  const [comment, setComment] = useState<string>('')
  const [isSubmittingReview, setIsSubmittingReview] = useState<boolean>(false)
  const [reviewConfirmation, setReviewConfirmation] = useState<string | null>(null)

  const [errorMessage, setErrorMessage] = useState<string | null>(null)
  const previousSessionRef = useRef<LiveSessionDto | null>(null)
  const stoppedSessionIdsRef = useRef<Set<string>>(new Set())
  const previewStartedAtRef = useRef<number | null>(null)

  const syncSessionFromApi = useCallback(async () => {
    try {
      const [latest, myBookings] = await Promise.all([
        fetchMyActiveSession(username),
        fetchClientBookings(userId).catch(() => [] as ClientBookingRecord[]),
      ])

      const nowMs = Date.now()
      const nextConfirmedBooking =
        myBookings
          .filter(
            (b) =>
              b.status === 'CONFIRMED' &&
              new Date(b.endTime).getTime() > nowMs,
          )
          .sort(
            (a, b) =>
              new Date(a.startTime).getTime() - new Date(b.startTime).getTime(),
          )[0] ?? null

      setUpcomingBooking(nextConfirmedBooking)

      if (latest && !stoppedSessionIdsRef.current.has(latest.id)) {
        previousSessionRef.current = latest
        setLiveSession(latest)
        setNowTickMs(Date.now())
        setErrorMessage(null)
      } else {
        const prev = previousSessionRef.current
        if (prev && !prev.id.startsWith('preview-')) {
          previousSessionRef.current = null
          setFinishedSummary((currentSummary) =>
            currentSummary ?? {
              sessionId: prev.id,
              placeName: prev.placeName,
              zoneName: prev.zoneName,
              tariffName: prev.tariffName,
              status: 'FINISHED',
              totalCost: prev.currentCost,
              durationMinutes: prev.durationMinutes,
              actualEndTime: new Date().toISOString(),
              message: t.finishedSeatFreed(prev.placeName),
            },
          )
          setLiveSession(null)
          return
        }

        const previewId = nextConfirmedBooking
          ? `preview-${nextConfirmedBooking.id}`
          : 'preview-session-demo'

        if (!stoppedSessionIdsRef.current.has(previewId)) {
          if (previewStartedAtRef.current === null) {
            previewStartedAtRef.current = Date.now()
          }
          const preview = buildPreviewSession(
            nextConfirmedBooking,
            previewStartedAtRef.current,
          )
          previousSessionRef.current = preview
          setLiveSession(preview)
          setNowTickMs(Date.now())
          setErrorMessage(null)
        } else {
          setLiveSession(null)
        }
      }
    } catch (err) {
      setErrorMessage(
        err instanceof Error ? err.message : 'Не вдалося оновити дані сесії з API',
      )
    } finally {
      setIsLoading(false)
    }
  }, [t, userId, username])

  useEffect(() => {
    if (finishedSummary) {
      return
    }

    let mounted = true

    const poll = () => {
      if (mounted) {
        void syncSessionFromApi()
      }
    }

    poll()
    const pollIntervalId = window.setInterval(poll, SESSION_POLL_INTERVAL_MS)
    const unsubscribeWs = subscribeToSessionEvents(poll)

    return () => {
      mounted = false
      window.clearInterval(pollIntervalId)
      unsubscribeWs()
    }
  }, [finishedSummary, syncSessionFromApi])

  useEffect(() => {
    if (!liveSession || liveSession.isPaused) {
      return
    }
    const tickId = window.setInterval(() => {
      setNowTickMs(Date.now())
    }, 1000)
    return () => window.clearInterval(tickId)
  }, [liveSession])

  const displayedRemainingSeconds = (() => {
    if (!liveSession) return 0
    if (liveSession.isPaused) {
      return liveSession.remainingSeconds
    }
    const elapsedSinceSync = Math.max(
      0,
      Math.floor((nowTickMs - liveSession.syncedAtMs) / 1000),
    )
    return Math.max(0, liveSession.remainingSeconds - elapsedSinceSync)
  })()

  const handleConfirmEarlyStop = async () => {
    if (!liveSession) return
    setErrorMessage(null)
    setIsStopping(true)

    try {
      const stopped = await stopClientSession(liveSession)
      stoppedSessionIdsRef.current.add(liveSession.id)
      previousSessionRef.current = null
      setLiveSession(null)
      setIsConfirmingStop(false)
      setReviewConfirmation(null)
      setRating(5)
      setComment('')
      setFinishedSummary(stopped)
    } catch (err) {
      setErrorMessage(
        err instanceof Error ? err.message : 'Помилка під час завершення сесії',
      )
    } finally {
      setIsStopping(false)
    }
  }

  const handleCloseFinishedCard = () => {
    setFinishedSummary(null)
    setReviewConfirmation(null)
    setRating(5)
    setComment('')
    setErrorMessage(null)
  }

  const handleSubmitReview = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault()
    if (!finishedSummary) return
    setErrorMessage(null)
    setIsSubmittingReview(true)

    try {
      const res = await submitSessionReview({
        sessionId: finishedSummary.sessionId,
        rating,
        comment,
      })
      setReviewConfirmation(res.message)
    } catch (err) {
      setErrorMessage(
        err instanceof Error ? err.message : 'Не вдалося зберегти оцінку візиту',
      )
    } finally {
      setIsSubmittingReview(false)
    }
  }

  return (
    <section
      aria-label={t.aria}
      className="mx-auto flex w-full max-w-4xl flex-col gap-6 py-3 sm:py-6"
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
            <button
              type="button"
              onClick={onNavigateCatalog}
              className="cursor-pointer rounded-xl border border-violet-500/40 bg-violet-500/10 px-4 py-2.5 text-xs font-semibold text-violet-300 transition hover:bg-violet-500/20"
            >
              {t.openCatalogBtn}
            </button>
          </div>
        </div>
      </div>

      {errorMessage && (
        <div
          role="alert"
          className="rounded-2xl border border-rose-500/40 bg-rose-500/10 px-5 py-4 text-sm font-medium text-rose-200"
        >
          {errorMessage}
        </div>
      )}

      {liveSession && !finishedSummary && (
        <div className="rounded-3xl border border-zinc-800 bg-zinc-900/90 p-6 shadow-2xl sm:p-8">
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-zinc-800 pb-5">
            <div
              className={`inline-flex items-center gap-2.5 rounded-2xl border px-4 py-2 ${
                liveSession.isPaused
                  ? 'border-amber-500/40 bg-amber-500/15 text-amber-300'
                  : 'border-emerald-500/40 bg-emerald-500/15 text-emerald-300'
              }`}
            >
              <span
                className={`h-2.5 w-2.5 rounded-full ${
                  liveSession.isPaused ? 'bg-amber-400' : 'animate-pulse bg-emerald-400'
                }`}
              />
              <span className="text-xs font-bold tracking-wider uppercase">
                {liveSession.isPaused ? t.statusPaused : t.statusActive}
              </span>
            </div>

            <div className="font-mono text-xs text-zinc-400">
              {t.startTimeLabel}:{' '}
              <strong className="text-zinc-200">
                {new Date(liveSession.startTime).toLocaleTimeString(
                  locale === 'en' ? 'en-US' : 'uk-UA',
                  { hour: '2-digit', minute: '2-digit' },
                )}
              </strong>
            </div>
          </div>

          {liveSession.isPaused && (
            <div className="mt-4 rounded-2xl border border-amber-500/30 bg-amber-500/10 px-4 py-3 text-xs font-medium text-amber-200">
              {t.pausedFreezeHint}
            </div>
          )}

          <div className="mt-6 grid grid-cols-1 gap-4 sm:grid-cols-12">
            <div className="flex flex-col items-center justify-center rounded-3xl border border-violet-500/30 bg-gradient-to-br from-zinc-950 via-zinc-950 to-violet-950/30 p-6 text-center sm:col-span-7">
              <div className="text-xs font-semibold tracking-wider text-zinc-400 uppercase">
                {t.countdownLabel}
              </div>
              <div className="mt-2 font-mono text-5xl font-black tracking-widest text-white sm:text-6xl">
                {formatCountdownHms(displayedRemainingSeconds)}
              </div>
              <div className="mt-2 text-xs text-zinc-400">
                {t.elapsedLabel}:{' '}
                <strong className="font-mono text-zinc-200">
                  {liveSession.durationMinutes} {t.minutesUnit}
                </strong>
              </div>
            </div>

            <div className="flex flex-col justify-center rounded-3xl border border-zinc-800 bg-zinc-950 p-6 sm:col-span-5">
              <div className="text-xs font-semibold tracking-wider text-zinc-400 uppercase">
                {t.currentCostLabel}
              </div>
              <div className="mt-2 font-mono text-4xl font-black text-emerald-400">
                {liveSession.currentCost} {t.currencyUnit}
              </div>
              <div className="mt-2 text-xs text-zinc-400">
                {localizeDynamicText(liveSession.tariffName, locale)}
              </div>
            </div>
          </div>

          <div className="mt-5 grid grid-cols-1 gap-4 sm:grid-cols-3">
            <div className="rounded-2xl border border-zinc-800 bg-zinc-950 p-4">
              <div className="text-xs text-zinc-400">{t.seatNumberLabel}</div>
              <div className="mt-1 font-mono text-xl font-black text-white">
                {t.seatPrefix}
                {liveSession.placeNumber} • {liveSession.placeName}
              </div>
            </div>

            <div className="rounded-2xl border border-zinc-800 bg-zinc-950 p-4">
              <div className="text-xs text-zinc-400">{t.hallZoneLabel}</div>
              <div className="mt-1 text-base font-extrabold text-violet-300">
                {localizeDynamicText(liveSession.zoneName, locale)}
              </div>
            </div>

            <div className="rounded-2xl border border-zinc-800 bg-zinc-950 p-4">
              <div className="text-xs text-zinc-400">{t.tariffLabel}</div>
              <div className="mt-1 text-sm font-bold text-zinc-100">
                {localizeDynamicText(liveSession.tariffName, locale)}
              </div>
            </div>
          </div>

          <div className="mt-6 flex flex-wrap items-center justify-between gap-3 border-t border-zinc-800 pt-6">
            <button
              type="button"
              onClick={() => setShowOrderStubInfo((prev) => !prev)}
              className="inline-flex cursor-pointer items-center gap-2.5 rounded-xl border border-zinc-700 bg-zinc-800/90 px-5 py-3 text-xs font-bold text-zinc-200 transition hover:border-violet-500/40 hover:bg-zinc-800"
            >
              <span>{t.orderMoreBtn}</span>
              <span className="rounded-md border border-violet-400/30 bg-violet-500/20 px-2 py-0.5 text-[10px] font-bold tracking-wider text-violet-300 uppercase">
                {t.orderMoreSoonBadge}
              </span>
            </button>

            <button
              type="button"
              onClick={() => setIsConfirmingStop(true)}
              className="cursor-pointer rounded-xl border border-rose-500/40 bg-rose-600/90 px-5 py-3 text-xs font-bold text-white shadow-lg shadow-rose-600/20 transition hover:bg-rose-500"
            >
              {t.stopEarlyBtn}
            </button>
          </div>

          {showOrderStubInfo && (
            <div className="mt-4 rounded-2xl border border-violet-500/30 bg-violet-500/10 px-4 py-3 text-xs text-violet-200">
              {t.orderMoreStubNotice}
            </div>
          )}

          {isConfirmingStop && (
            <div
              role="dialog"
              aria-modal="false"
              aria-label={t.confirmModalTitle}
              className="mt-5 rounded-2xl border border-rose-500/40 bg-zinc-950 p-5 shadow-xl"
            >
              <h2 className="text-base font-extrabold text-white">
                {t.confirmModalTitle}
              </h2>
              <p className="mt-1.5 text-xs leading-relaxed text-zinc-300">
                {t.confirmModalDesc}
              </p>

              <div className="mt-4 flex flex-wrap items-center gap-3">
                <button
                  type="button"
                  disabled={isStopping}
                  onClick={handleConfirmEarlyStop}
                  className="cursor-pointer rounded-xl bg-rose-600 px-5 py-2.5 text-xs font-bold text-white transition hover:bg-rose-500 disabled:opacity-50"
                >
                  {isStopping ? t.confirmStopStoppingBtn : t.confirmStopYesBtn}
                </button>
                <button
                  type="button"
                  disabled={isStopping}
                  onClick={() => setIsConfirmingStop(false)}
                  className="cursor-pointer rounded-xl border border-zinc-700 bg-zinc-800 px-4 py-2.5 text-xs font-semibold text-zinc-200 transition hover:bg-zinc-700"
                >
                  {t.confirmStopCancelBtn}
                </button>
              </div>
            </div>
          )}
        </div>
      )}

      {finishedSummary && (
        <div className="rounded-3xl border border-zinc-800 bg-zinc-900/90 p-6 shadow-2xl sm:p-8">
          <div className="flex flex-wrap items-start justify-between gap-4 border-b border-zinc-800 pb-5">
            <div>
              <span className="inline-block rounded-lg border border-emerald-500/30 bg-emerald-500/10 px-3 py-1 text-xs font-semibold text-emerald-300">
                {t.finishedBadge}
              </span>
              <h2 className="mt-3 text-2xl font-extrabold text-white">
                {t.finishedTitle}
              </h2>
              <p className="mt-1 text-sm text-zinc-300">
                {localizeDynamicText(finishedSummary.message, locale)}
              </p>
            </div>

            <button
              type="button"
              onClick={handleCloseFinishedCard}
              className="cursor-pointer rounded-xl border border-zinc-700 bg-zinc-800 px-4 py-2 text-xs font-semibold text-zinc-200 transition hover:bg-zinc-700"
            >
              {t.dismissReviewBtn} ✕
            </button>
          </div>

          <div className="mt-5 grid grid-cols-1 gap-4 sm:grid-cols-3">
            <div className="rounded-2xl border border-zinc-800 bg-zinc-950 p-4">
              <div className="text-xs text-zinc-400">{t.seatNumberLabel}</div>
              <div className="mt-1 font-mono text-lg font-extrabold text-white">
                {finishedSummary.placeName}
              </div>
              <div className="mt-0.5 text-xs text-violet-300">
                {localizeDynamicText(finishedSummary.zoneName, locale)}
              </div>
            </div>

            <div className="rounded-2xl border border-zinc-800 bg-zinc-950 p-4">
              <div className="text-xs text-zinc-400">{t.finalDurationLabel}</div>
              <div className="mt-1 font-mono text-lg font-extrabold text-white">
                {finishedSummary.durationMinutes} {t.minutesUnit}
              </div>
            </div>

            <div className="rounded-2xl border border-zinc-800 bg-zinc-950 p-4">
              <div className="text-xs text-zinc-400">{t.finalChargedLabel}</div>
              <div className="mt-1 font-mono text-xl font-black text-emerald-400">
                {finishedSummary.totalCost} {t.currencyUnit}
              </div>
            </div>
          </div>

          {reviewConfirmation ? (
            <div className="mt-6 flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-emerald-500/40 bg-emerald-500/10 p-5">
              <div>
                <div className="text-base font-extrabold text-emerald-300">
                  {t.reviewSubmittedTitle}
                </div>
                <p className="mt-1 text-xs text-emerald-100">
                  {localizeDynamicText(reviewConfirmation, locale)}
                </p>
              </div>
              <button
                type="button"
                onClick={handleCloseFinishedCard}
                className="cursor-pointer rounded-xl bg-emerald-600 px-5 py-2.5 text-xs font-bold text-white transition hover:bg-emerald-500"
              >
                {t.dismissReviewBtn}
              </button>
            </div>
          ) : (
            <form
              onSubmit={handleSubmitReview}
              className="mt-6 rounded-2xl border border-zinc-800 bg-zinc-950 p-5"
            >
              <h3 className="text-lg font-bold text-white">{t.reviewTitle}</h3>
              <p className="mt-1 text-xs text-zinc-400">{t.reviewSubtitle}</p>

              <div className="mt-4 flex items-center gap-2">
                {STAR_VALUES.map((star) => {
                  const active = star <= rating
                  return (
                    <button
                      key={star}
                      type="button"
                      onClick={() => setRating(star)}
                      aria-label={`${star} / 5`}
                      className={`flex h-11 w-11 cursor-pointer items-center justify-center rounded-xl border text-xl transition ${
                        active
                          ? 'border-amber-400 bg-amber-500/20 text-amber-300'
                          : 'border-zinc-800 bg-zinc-900 text-zinc-600 hover:border-zinc-700 hover:text-zinc-400'
                      }`}
                    >
                      ★
                    </button>
                  )
                })}
                <span className="ml-2 font-mono text-sm font-bold text-amber-300">
                  {rating} / 5
                </span>
              </div>

              <div className="mt-4">
                <label
                  htmlFor="session-review-comment"
                  className="block text-xs font-medium text-zinc-300"
                >
                  {t.reviewCommentLabel}
                </label>
                <textarea
                  id="session-review-comment"
                  rows={3}
                  value={comment}
                  onChange={(e) => setComment(e.target.value)}
                  placeholder={t.reviewCommentPlaceholder}
                  className="mt-1.5 w-full rounded-xl border border-zinc-700 bg-zinc-900 px-4 py-2.5 text-sm text-white placeholder:text-zinc-500 focus:border-violet-500 focus:outline-none"
                />
              </div>

              <div className="mt-4 flex flex-wrap items-center gap-3">
                <button
                  type="submit"
                  disabled={isSubmittingReview}
                  className="cursor-pointer rounded-xl bg-violet-600 px-6 py-3 text-xs font-bold text-white shadow-lg shadow-violet-600/25 transition hover:bg-violet-500 disabled:opacity-50"
                >
                  {isSubmittingReview ? t.submittingReviewBtn : t.submitReviewBtn}
                </button>
                <button
                  type="button"
                  disabled={isSubmittingReview}
                  onClick={handleCloseFinishedCard}
                  className="cursor-pointer rounded-xl border border-zinc-700 bg-zinc-800 px-4 py-3 text-xs font-semibold text-zinc-300 transition hover:bg-zinc-700 disabled:opacity-50"
                >
                  {t.dismissReviewBtn}
                </button>
              </div>
            </form>
          )}
        </div>
      )}

      {!liveSession && !finishedSummary && (
        <div className="rounded-3xl border border-zinc-800 bg-zinc-900/90 p-6 shadow-xl sm:p-8">
          {isLoading ? (
            <p className="text-center text-sm text-zinc-400">{t.loadingText}</p>
          ) : upcomingBooking ? (
            <div className="space-y-5">
              <div className="border-b border-zinc-800 pb-4">
                <span className="inline-block rounded-lg border border-violet-500/30 bg-violet-500/10 px-3 py-1 text-xs font-semibold text-violet-300">
                  {t.upcomingBookingBadge}
                </span>
                <h2 className="mt-3 text-xl font-extrabold text-white sm:text-2xl">
                  {t.upcomingBookingTitle}
                </h2>
                <p className="mt-1 text-xs leading-relaxed text-zinc-400 sm:text-sm">
                  {t.upcomingBookingDesc}
                </p>
              </div>

              <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
                <div className="rounded-2xl border border-zinc-800 bg-zinc-950 p-4">
                  <div className="text-xs text-zinc-400">{t.seatNumberLabel}</div>
                  <div className="mt-1 font-mono text-xl font-black text-white">
                    {upcomingBooking.computerName}
                  </div>
                  <div className="mt-0.5 text-xs text-violet-300">
                    {localizeDynamicText(upcomingBooking.zoneName, locale)}
                  </div>
                </div>

                <div className="rounded-2xl border border-zinc-800 bg-zinc-950 p-4">
                  <div className="text-xs text-zinc-400">{t.upcomingTimeLabel}</div>
                  <div className="mt-1 font-mono text-base font-extrabold text-white">
                    {new Date(upcomingBooking.startTime).toLocaleDateString(
                      locale === 'en' ? 'en-US' : 'uk-UA',
                      { day: '2-digit', month: '2-digit', year: 'numeric' },
                    )}
                  </div>
                  <div className="mt-0.5 font-mono text-sm font-bold text-emerald-400">
                    {new Date(upcomingBooking.startTime).toLocaleTimeString(
                      locale === 'en' ? 'en-US' : 'uk-UA',
                      { hour: '2-digit', minute: '2-digit' },
                    )}{' '}
                    –{' '}
                    {new Date(upcomingBooking.endTime).toLocaleTimeString(
                      locale === 'en' ? 'en-US' : 'uk-UA',
                      { hour: '2-digit', minute: '2-digit' },
                    )}
                  </div>
                </div>

                <div className="rounded-2xl border border-zinc-800 bg-zinc-950 p-4">
                  <div className="text-xs text-zinc-400">{t.tariffLabel}</div>
                  <div className="mt-1 text-sm font-bold text-zinc-100">
                    {localizeDynamicText(upcomingBooking.tariffName, locale)}
                  </div>
                  <div className="mt-1 font-mono text-sm font-extrabold text-emerald-400">
                    {upcomingBooking.totalAmount} {t.currencyUnit}
                  </div>
                </div>
              </div>
            </div>
          ) : (
            <div className="mx-auto max-w-md space-y-4 text-center">
              <h2 className="text-xl font-bold text-white">
                {t.noActiveSessionTitle}
              </h2>
              <p className="text-xs leading-relaxed text-zinc-400 sm:text-sm">
                {t.noActiveSessionDesc}
              </p>
              <button
                type="button"
                onClick={onNavigateBooking}
                className="cursor-pointer rounded-xl bg-violet-600 px-6 py-3 text-xs font-bold text-white shadow-lg shadow-violet-600/25 transition hover:bg-violet-500"
              >
                {t.bookSeatBtn}
              </button>
            </div>
          )}
        </div>
      )}
    </section>
  )
}
