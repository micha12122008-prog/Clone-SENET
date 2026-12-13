import { useCallback, useEffect, useMemo, useState, type FormEvent } from 'react'
import {
  NOTIFICATIONS_POLL_INTERVAL_MS,
  fetchInAppNotifications,
  markAllInAppNotificationsRead,
  markInAppNotificationRead,
  submitClientFeedback,
} from '../api/barApi'
import { localizeDynamicText } from '../i18n/localizeDynamicText'
import type { ShellLocale } from '../i18n/shellLabels'
import type { InAppNotificationDto } from '../types/bar'

interface NotificationsCenterScreenProps {
  locale?: ShellLocale
  onNavigateHome: () => void
  onNavigateMenu: () => void
  onUnreadCountChange?: (count: number) => void
}

type NotificationFilterKey = 'all' | 'unread' | 'orders' | 'bookings' | 'other'

const STAR_VALUES = [1, 2, 3, 4, 5] as const

const FEEDBACK_TOPICS = {
  uk: ['Загальне враження', 'Бар та меню', 'ПК та ігровий зал', 'Інше'],
  en: ['General Impression', 'Bar & Menu', 'PC & Gaming Hall', 'Other'],
} as const

const NOTIFICATIONS_TEXT = {
  uk: {
    aria: 'Центр сповіщень та зворотного зв’язку',
    badge: 'Сповіщення в застосунку',
    title: 'Центр сповіщень',
    subtitle:
      'Усі події щодо бронювань, замовлень із бару, сесій та наступного візиту з’являються тут автоматично.',
    backHomeBtn: '← На головну',
    openMenuBtn: 'Меню бару',
    markAllReadBtn: 'Позначити всі прочитаними',
    markReadBtn: 'Прочитано',
    unreadBadge: (n: number) => `Непрочитаних: ${n}`,
    filters: {
      all: 'Усі',
      unread: 'Непрочитані',
      orders: 'Замовлення',
      bookings: 'Бронювання',
      other: 'Сесії та візит',
    } as Record<NotificationFilterKey, string>,
    loadingText: 'Оновлення сповіщень...',
    emptyText: 'У цій вкладці зараз немає сповіщень.',
    feedbackBadge: 'Зворотний зв’язок',
    feedbackTitle: 'Поділіться враженнями про клуб',
    feedbackSubtitle:
      'Проста форма для ваших побажань щодо залу, ПК чи меню бару.',
    topicLabel: 'Тема',
    ratingLabel: 'Оцінка (необов’язково)',
    messageLabel: 'Повідомлення',
    messagePlaceholder: 'Напишіть ваш відгук або побажання...',
    messageRequiredErr: 'Введіть текст повідомлення перед надсиланням.',
    submitFeedbackBtn: 'Надіслати повідомлення',
    submittingFeedbackBtn: 'Надсилання...',
    sendAnotherBtn: 'Надіслати ще одне',
  },
  en: {
    aria: 'In-App Notifications Center and Feedback',
    badge: 'In-App Notifications',
    title: 'Notifications Center',
    subtitle:
      'All booking, bar order, session, and next-visit updates appear here automatically.',
    backHomeBtn: '← Back to Home',
    openMenuBtn: 'Bar Menu',
    markAllReadBtn: 'Mark all as read',
    markReadBtn: 'Mark read',
    unreadBadge: (n: number) => `Unread: ${n}`,
    filters: {
      all: 'All',
      unread: 'Unread',
      orders: 'Orders',
      bookings: 'Bookings',
      other: 'Sessions & Visit',
    } as Record<NotificationFilterKey, string>,
    loadingText: 'Updating notifications...',
    emptyText: 'No notifications in this category yet.',
    feedbackBadge: 'Feedback',
    feedbackTitle: 'Share Your Feedback',
    feedbackSubtitle:
      'A simple form for your impressions about the club, PCs, or bar menu.',
    topicLabel: 'Topic',
    ratingLabel: 'Rating (optional)',
    messageLabel: 'Message',
    messagePlaceholder: 'Write your feedback or suggestion...',
    messageRequiredErr: 'Please enter a message before submitting.',
    submitFeedbackBtn: 'Send Feedback',
    submittingFeedbackBtn: 'Sending...',
    sendAnotherBtn: 'Send another',
  },
} as const

function matchesFilter(
  item: InAppNotificationDto,
  filter: NotificationFilterKey,
): boolean {
  if (filter === 'all') return true
  if (filter === 'unread') return !item.isRead
  const text = `${item.type} ${item.title} ${item.message}`.toLowerCase()
  const isOrder = /order|замовлен|бар|готується|видано/.test(text)
  const isBooking = /book|брон|hold|утриман/.test(text)
  if (filter === 'orders') return isOrder
  if (filter === 'bookings') return isBooking
  return !isOrder && !isBooking
}

export function NotificationsCenterScreen({
  locale = 'uk',
  onNavigateHome,
  onNavigateMenu,
  onUnreadCountChange,
}: NotificationsCenterScreenProps) {
  const t = NOTIFICATIONS_TEXT[locale]
  const topics = FEEDBACK_TOPICS[locale]

  const [items, setItems] = useState<InAppNotificationDto[]>([])
  const [unreadCount, setUnreadCount] = useState<number>(0)
  const [filter, setFilter] = useState<NotificationFilterKey>('all')
  const [isLoading, setIsLoading] = useState<boolean>(true)
  const [errorMessage, setErrorMessage] = useState<string | null>(null)

  const [topic, setTopic] = useState<string>(topics[0])
  const [rating, setRating] = useState<number>(5)
  const [feedbackMessage, setFeedbackMessage] = useState<string>('')
  const [isSubmittingFeedback, setIsSubmittingFeedback] = useState<boolean>(false)
  const [feedbackError, setFeedbackError] = useState<string | null>(null)
  const [feedbackSuccess, setFeedbackSuccess] = useState<string | null>(null)

  const syncNotifications = useCallback(async () => {
    try {
      const feed = await fetchInAppNotifications()
      setItems(feed.items)
      setUnreadCount(feed.unreadCount)
      onUnreadCountChange?.(feed.unreadCount)
      setErrorMessage(null)
    } catch (err) {
      setErrorMessage(
        err instanceof Error ? err.message : 'Не вдалося завантажити сповіщення',
      )
    } finally {
      setIsLoading(false)
    }
  }, [onUnreadCountChange])

  useEffect(() => {
    const initialTimer = window.setTimeout(() => {
      void syncNotifications()
    }, 0)
    const timer = window.setInterval(() => {
      void syncNotifications()
    }, NOTIFICATIONS_POLL_INTERVAL_MS)
    return () => {
      window.clearTimeout(initialTimer)
      window.clearInterval(timer)
    }
  }, [syncNotifications])

  const filteredItems = useMemo(
    () => items.filter((item) => matchesFilter(item, filter)),
    [filter, items],
  )

  const handleMarkRead = async (id: string) => {
    setItems((prev) =>
      prev.map((item) => (item.id === id ? { ...item, isRead: true } : item)),
    )
    setUnreadCount((prev) => {
      const next = Math.max(0, prev - 1)
      onUnreadCountChange?.(next)
      return next
    })
    try {
      await markInAppNotificationRead(id)
    } catch {
      void syncNotifications()
    }
  }

  const handleMarkAllRead = async () => {
    setItems((prev) => prev.map((item) => ({ ...item, isRead: true })))
    setUnreadCount(0)
    onUnreadCountChange?.(0)
    try {
      await markAllInAppNotificationsRead()
    } catch {
      void syncNotifications()
    }
  }

  const handleFeedbackSubmit = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault()
    setFeedbackError(null)
    if (!feedbackMessage.trim()) {
      setFeedbackError(t.messageRequiredErr)
      return
    }
    setIsSubmittingFeedback(true)
    try {
      const res = await submitClientFeedback({
        topic,
        rating,
        message: feedbackMessage,
      })
      setFeedbackSuccess(res.message)
      setFeedbackMessage('')
    } catch (err) {
      setFeedbackError(
        err instanceof Error ? err.message : 'Не вдалося надіслати повідомлення',
      )
    } finally {
      setIsSubmittingFeedback(false)
    }
  }

  return (
    <section
      aria-label={t.aria}
      className="mx-auto flex w-full max-w-6xl flex-col gap-6 py-3 sm:py-6"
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
              onClick={onNavigateMenu}
              className="cursor-pointer rounded-xl border border-violet-500/40 bg-violet-500/10 px-4 py-2.5 text-xs font-semibold text-violet-300 transition hover:bg-violet-500/20"
            >
              {t.openMenuBtn}
            </button>
          </div>
        </div>
      </div>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        <div className="space-y-4 rounded-3xl border border-zinc-800 bg-zinc-900/90 p-5 shadow-xl lg:col-span-7 sm:p-6">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <span className="rounded-lg border border-emerald-500/30 bg-emerald-500/10 px-3 py-1 text-xs font-bold text-emerald-300">
              {t.unreadBadge(unreadCount)}
            </span>

            {unreadCount > 0 && (
              <button
                type="button"
                onClick={handleMarkAllRead}
                className="cursor-pointer rounded-xl border border-zinc-700 bg-zinc-800 px-3.5 py-1.5 text-xs font-semibold text-zinc-200 transition hover:bg-zinc-700"
              >
                {t.markAllReadBtn}
              </button>
            )}
          </div>

          <div className="flex flex-wrap gap-2">
            {(Object.keys(t.filters) as NotificationFilterKey[]).map((key) => {
              const active = filter === key
              return (
                <button
                  key={key}
                  type="button"
                  onClick={() => setFilter(key)}
                  className={`cursor-pointer rounded-xl border px-3 py-1.5 text-xs font-bold transition ${
                    active
                      ? 'border-violet-500 bg-violet-600 text-white'
                      : 'border-zinc-800 bg-zinc-950 text-zinc-400 hover:border-zinc-700 hover:text-white'
                  }`}
                >
                  {t.filters[key]}
                </button>
              )
            })}
          </div>

          {errorMessage && (
            <div
              role="alert"
              className="rounded-2xl border border-rose-500/40 bg-rose-500/10 px-4 py-3 text-xs text-rose-200"
            >
              {errorMessage}
            </div>
          )}

          {isLoading ? (
            <p className="py-6 text-center text-sm text-zinc-400">{t.loadingText}</p>
          ) : filteredItems.length === 0 ? (
            <p className="py-6 text-center text-sm text-zinc-400">{t.emptyText}</p>
          ) : (
            <div className="space-y-3">
              {filteredItems.map((notif) => (
                <article
                  key={notif.id}
                  className={`rounded-2xl border p-4 transition ${
                    notif.isRead
                      ? 'border-zinc-800 bg-zinc-950/70'
                      : 'border-violet-500/40 bg-violet-500/10'
                  }`}
                >
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0">
                      <div className="flex items-center gap-2">
                        {!notif.isRead && (
                          <span className="h-2 w-2 shrink-0 rounded-full bg-violet-400" />
                        )}
                        <h3 className="text-sm font-bold text-white">
                          {localizeDynamicText(notif.title, locale)}
                        </h3>
                      </div>
                      <p className="mt-1 text-xs leading-relaxed text-zinc-300">
                        {localizeDynamicText(notif.message, locale)}
                      </p>
                      <div className="mt-2 font-mono text-[11px] text-zinc-500">
                        {new Date(notif.createdAt).toLocaleString(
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

                    {!notif.isRead && (
                      <button
                        type="button"
                        onClick={() => handleMarkRead(notif.id)}
                        className="shrink-0 cursor-pointer rounded-lg border border-zinc-700 bg-zinc-800 px-2.5 py-1 text-[11px] font-semibold text-zinc-200 transition hover:bg-zinc-700"
                      >
                        {t.markReadBtn}
                      </button>
                    )}
                  </div>
                </article>
              ))}
            </div>
          )}
        </div>

        <div className="rounded-3xl border border-zinc-800 bg-zinc-900/90 p-5 shadow-xl lg:col-span-5 lg:self-start sm:p-6">
          <span className="rounded-lg border border-emerald-500/30 bg-emerald-500/10 px-2.5 py-0.5 text-xs font-semibold text-emerald-300">
            {t.feedbackBadge}
          </span>
          <h2 className="mt-2 text-xl font-extrabold text-white">
            {t.feedbackTitle}
          </h2>
          <p className="mt-1 text-xs text-zinc-400">{t.feedbackSubtitle}</p>

          {feedbackSuccess ? (
            <div className="mt-5 space-y-4 rounded-2xl border border-emerald-500/40 bg-emerald-500/10 p-5">
              <p className="text-sm font-semibold text-emerald-200">
                {localizeDynamicText(feedbackSuccess, locale)}
              </p>
              <button
                type="button"
                onClick={() => setFeedbackSuccess(null)}
                className="cursor-pointer rounded-xl bg-emerald-600 px-4 py-2 text-xs font-bold text-white transition hover:bg-emerald-500"
              >
                {t.sendAnotherBtn}
              </button>
            </div>
          ) : (
            <form onSubmit={handleFeedbackSubmit} className="mt-5 space-y-4">
              {feedbackError && (
                <div
                  role="alert"
                  className="rounded-xl border border-rose-500/40 bg-rose-500/10 px-3.5 py-2.5 text-xs text-rose-200"
                >
                  {feedbackError}
                </div>
              )}

              <div>
                <label
                  htmlFor="feedback-topic"
                  className="block text-xs font-medium text-zinc-300"
                >
                  {t.topicLabel}
                </label>
                <select
                  id="feedback-topic"
                  value={topic}
                  onChange={(e) => setTopic(e.target.value)}
                  className="mt-1.5 w-full rounded-xl border border-zinc-700 bg-zinc-950 px-3.5 py-2.5 text-xs font-medium text-white focus:border-violet-500 focus:outline-none"
                >
                  {topics.map((option) => (
                    <option key={option} value={option}>
                      {option}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <div className="text-xs font-medium text-zinc-300">
                  {t.ratingLabel}
                </div>
                <div className="mt-1.5 flex items-center gap-1.5">
                  {STAR_VALUES.map((star) => {
                    const active = star <= rating
                    return (
                      <button
                        key={star}
                        type="button"
                        onClick={() => setRating(star)}
                        aria-label={`${star} / 5`}
                        className={`flex h-9 w-9 cursor-pointer items-center justify-center rounded-lg border text-lg transition ${
                          active
                            ? 'border-amber-400 bg-amber-500/20 text-amber-300'
                            : 'border-zinc-800 bg-zinc-950 text-zinc-600 hover:border-zinc-700'
                        }`}
                      >
                        ★
                      </button>
                    )
                  })}
                  <span className="ml-1.5 font-mono text-xs font-bold text-amber-300">
                    {rating} / 5
                  </span>
                </div>
              </div>

              <div>
                <label
                  htmlFor="feedback-message"
                  className="block text-xs font-medium text-zinc-300"
                >
                  {t.messageLabel}
                </label>
                <textarea
                  id="feedback-message"
                  rows={4}
                  value={feedbackMessage}
                  onChange={(e) => setFeedbackMessage(e.target.value)}
                  placeholder={t.messagePlaceholder}
                  className="mt-1.5 w-full rounded-xl border border-zinc-700 bg-zinc-950 px-3.5 py-2.5 text-sm text-white placeholder:text-zinc-500 focus:border-violet-500 focus:outline-none"
                />
              </div>

              <button
                type="submit"
                disabled={isSubmittingFeedback}
                className="w-full cursor-pointer rounded-xl bg-violet-600 px-5 py-3 text-xs font-bold text-white shadow-lg shadow-violet-600/20 transition hover:bg-violet-500 disabled:opacity-50"
              >
                {isSubmittingFeedback ? t.submittingFeedbackBtn : t.submitFeedbackBtn}
              </button>
            </form>
          )}
        </div>
      </div>
    </section>
  )
}
