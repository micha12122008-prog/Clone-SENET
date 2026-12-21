import { useCallback, useEffect, useMemo, useState } from 'react'
import {
  ORDERS_POLL_INTERVAL_MS,
  createBarOrder,
  fetchBarMenu,
  fetchMyBarOrders,
} from '../api/barApi'
import { fetchMyActiveSession } from '../api/sessionsApi'
import { localizeDynamicText } from '../i18n/localizeDynamicText'
import type { ShellLocale } from '../i18n/shellLabels'
import type { AuthSession } from '../types/auth'
import type {
  BarCategoryKey,
  BarMenuItemDto,
  BarOrderDto,
  BarOrderPaymentMethod,
  BarOrderStatus,
} from '../types/bar'
import type { LiveSessionDto } from '../types/session'
import { resolveMenuItemPhoto } from '../utils/clubMedia'

interface BarMenuScreenProps {
  locale?: ShellLocale
  session: AuthSession | null
  onNavigateSession: () => void
  onNavigateNotifications: () => void
  onBalanceDelta?: (deltaAmount: number) => void
}

const ORDER_STATUS_STEPS: BarOrderStatus[] = ['new', 'preparing', 'issued']

const ORDER_STATUS_INDEX: Record<BarOrderStatus, number> = {
  new: 0,
  preparing: 1,
  issued: 2,
}

const CATEGORY_ORDER: BarCategoryKey[] = [
  'all',
  'coffee',
  'energy',
  'soda',
  'tea',
  'snacks',
  'fastfood',
  'pizza',
  'desserts',
  'dymochok',
]

const BAR_TEXT = {
  uk: {
    aria: 'Меню бару та замовлення під час сесії',
    badge: 'Меню бару',
    title: 'Замовлення до ігрового місця',
    subtitle:
      'Оберіть напої, снеки чи позицію «Димочок» — місце та зал підставляються автоматично з вашої активної сесії.',
    promoBanner:
      'Акція клубу: комбо напій + снек під час ігрової сесії за спеціальною ціною на барі.',
    backSessionBtn: '← До живої сесії',
    openNotificationsBtn: 'Сповіщення',
    activeSessionDeliveryTitle: 'Доставка до вашого місця',
    seatPrefix: 'Місце №',
    hallLabel: 'Зал',
    noActiveSessionTitle: 'Замовлення до місця доступне під час активної сесії',
    noActiveSessionDesc:
      'Щойно адміністратор запустить вашу сесію, номер місця та зал заповняться автоматично, і ви зможете оформити замовлення.',
    categories: {
      all: 'Усі',
      coffee: 'Кава',
      energy: 'Енергетики',
      soda: 'Газовані напої',
      tea: 'Чай',
      snacks: 'Снеки',
      fastfood: 'Фастфуд',
      pizza: 'Піца',
      desserts: 'Десерти',
      dymochok: 'Димочок',
    } as Record<BarCategoryKey, string>,
    dymochokBadge: 'Особлива позиція',
    unavailableLabel: 'Тимчасово немає',
    addToCartBtn: 'Додати',
    emptyCategoryText: 'У цій категорії зараз немає доступних позицій.',
    loadingMenuText: 'Завантаження меню бару...',
    cartTitle: 'Ваше замовлення',
    cartEmptyText: 'Додайте позиції з меню ліворуч, щоб оформити замовлення до вашого місця.',
    deliverySeatLabel: 'Місце та зал',
    paymentTitle: 'Спосіб оплати',
    payBalance: 'З балансу',
    payOnSite: 'На місці',
    currentBalanceLabel: 'Баланс',
    totalLabel: 'До сплати',
    submitOrderBtn: 'Оформити замовлення',
    submittingOrderBtn: 'Оформлення...',
    insufficientBalanceErr: 'Недостатньо коштів на балансі для оплати замовлення.',
    ordersTitle: 'Мої замовлення',
    ordersSubtitle: 'Статус оновлюється автоматично без перезавантаження сторінки.',
    ordersEmptyText: 'У вас ще немає замовлень із бару.',
    statusLabels: {
      new: 'Прийнято',
      preparing: 'Готується',
      issued: 'Видано',
    } as Record<BarOrderStatus, string>,
    currencyUnit: 'грн',
  },
  en: {
    aria: 'Bar Menu and In-Session Ordering',
    badge: 'Bar Menu',
    title: 'Order to Your Gaming Seat',
    subtitle:
      'Choose drinks, snacks, or Dymochok — your seat and hall are filled automatically from your active session.',
    promoBanner:
      'Club Promo: Drink + Snack combo during your active gaming session at a special bar price.',
    backSessionBtn: '← Live Session',
    openNotificationsBtn: 'Notifications',
    activeSessionDeliveryTitle: 'Delivery to Your Seat',
    seatPrefix: 'Seat #',
    hallLabel: 'Hall',
    noActiveSessionTitle: 'Seat ordering is available during an active session',
    noActiveSessionDesc:
      'Once the administrator starts your session, your seat number and hall will populate automatically.',
    categories: {
      all: 'All',
      coffee: 'Coffee',
      energy: 'Energy Drinks',
      soda: 'Soda',
      tea: 'Tea',
      snacks: 'Snacks',
      fastfood: 'Fast Food',
      pizza: 'Pizza',
      desserts: 'Desserts',
      dymochok: 'Dymochok',
    } as Record<BarCategoryKey, string>,
    dymochokBadge: 'Special Item',
    unavailableLabel: 'Out of stock',
    addToCartBtn: 'Add',
    emptyCategoryText: 'No available items in this category right now.',
    loadingMenuText: 'Loading bar menu...',
    cartTitle: 'Your Order',
    cartEmptyText: 'Add items from the menu to place an order to your gaming seat.',
    deliverySeatLabel: 'Seat & Hall',
    paymentTitle: 'Payment Method',
    payBalance: 'From Balance',
    payOnSite: 'On Site',
    currentBalanceLabel: 'Balance',
    totalLabel: 'Total',
    submitOrderBtn: 'Place Order',
    submittingOrderBtn: 'Placing order...',
    insufficientBalanceErr: 'Insufficient balance to pay for this order.',
    ordersTitle: 'My Orders',
    ordersSubtitle: 'Order status updates automatically without reloading the page.',
    ordersEmptyText: 'You have no bar orders yet.',
    statusLabels: {
      new: 'Accepted',
      preparing: 'Preparing',
      issued: 'Issued',
    } as Record<BarOrderStatus, string>,
    currencyUnit: 'UAH',
  },
} as const

export function BarMenuScreen({
  locale = 'uk',
  session,
  onNavigateSession,
  onNavigateNotifications,
  onBalanceDelta,
}: BarMenuScreenProps) {
  const t = BAR_TEXT[locale]
  const username = session?.user.username
  const userBalance = session?.user.balance ?? 0

  const [activeSession, setActiveSession] = useState<LiveSessionDto | null>(null)
  const [menuItems, setMenuItems] = useState<BarMenuItemDto[]>([])
  const [orders, setOrders] = useState<BarOrderDto[]>([])
  const [selectedCategory, setSelectedCategory] = useState<BarCategoryKey>('all')
  const [cart, setCart] = useState<Record<string, number>>({})
  const [paymentMethod, setPaymentMethod] = useState<BarOrderPaymentMethod>('BALANCE')

  const [isLoadingMenu, setIsLoadingMenu] = useState<boolean>(true)
  const [isSubmitting, setIsSubmitting] = useState<boolean>(false)
  const [errorMessage, setErrorMessage] = useState<string | null>(null)
  const [successMessage, setSuccessMessage] = useState<string | null>(null)

  const loadLiveState = useCallback(async () => {
    try {
      const [liveSess, myOrders] = await Promise.all([
        fetchMyActiveSession(username).catch(() => null),
        fetchMyBarOrders().catch(() => [] as BarOrderDto[]),
      ])
      setActiveSession(liveSess)
      setOrders(myOrders)
    } catch {
      return
    }
  }, [username])

  useEffect(() => {
    let mounted = true
    fetchBarMenu()
      .then((items) => {
        if (mounted) {
          setMenuItems(items)
        }
      })
      .catch((err) => {
        if (mounted) {
          setErrorMessage(
            err instanceof Error ? err.message : 'Не вдалося завантажити меню бару',
          )
        }
      })
      .finally(() => {
        if (mounted) {
          setIsLoadingMenu(false)
        }
      })

    return () => {
      mounted = false
    }
  }, [])

  useEffect(() => {
    const initialTimer = window.setTimeout(() => {
      void loadLiveState()
    }, 0)
    const timer = window.setInterval(() => {
      void loadLiveState()
    }, ORDERS_POLL_INTERVAL_MS)
    return () => {
      window.clearTimeout(initialTimer)
      window.clearInterval(timer)
    }
  }, [loadLiveState])

  const filteredMenu = useMemo(() => {
    if (selectedCategory === 'all') {
      return menuItems
    }
    return menuItems.filter((item) => item.category === selectedCategory)
  }, [menuItems, selectedCategory])

  const cartLines = useMemo(() => {
    const byId = new Map(menuItems.map((m) => [m.id, m]))
    return Object.entries(cart)
      .filter(([, qty]) => qty > 0)
      .map(([id, qty]) => {
        const item = byId.get(id)
        if (!item) return null
        return { item, quantity: qty, subtotal: Number((item.price * qty).toFixed(2)) }
      })
      .filter(
        (line): line is { item: BarMenuItemDto; quantity: number; subtotal: number } =>
          line !== null,
      )
  }, [cart, menuItems])

  const cartTotal = useMemo(
    () => Number(cartLines.reduce((acc, line) => acc + line.subtotal, 0).toFixed(2)),
    [cartLines],
  )

  const adjustCartQuantity = (productId: string, delta: number) => {
    setCart((prev) => {
      const nextQty = Math.max(0, (prev[productId] ?? 0) + delta)
      if (nextQty === 0) {
        const rest = { ...prev }
        delete rest[productId]
        return rest
      }
      return { ...prev, [productId]: nextQty }
    })
  }

  const handlePlaceOrder = async () => {
    if (!activeSession || cartLines.length === 0) {
      return
    }
    setErrorMessage(null)
    setSuccessMessage(null)

    if (paymentMethod === 'BALANCE' && userBalance < cartTotal) {
      setErrorMessage(t.insufficientBalanceErr)
      return
    }

    setIsSubmitting(true)
    try {
      const res = await createBarOrder({
        sessionId: activeSession.id,
        computerId: activeSession.placeId,
        placeNumber: activeSession.placeNumber,
        paymentMethod,
        items: cartLines.map((line) => ({
          productId: line.item.id,
          quantity: line.quantity,
        })),
      })

      if (paymentMethod === 'BALANCE' && onBalanceDelta) {
        const spent = res.totalAmount > 0 ? res.totalAmount : cartTotal
        onBalanceDelta(-spent)
      }

      setCart({})
      setSuccessMessage(res.message)
      await loadLiveState()
    } catch (err) {
      setErrorMessage(
        err instanceof Error ? err.message : 'Не вдалося оформити замовлення',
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
              onClick={onNavigateSession}
              className="cursor-pointer rounded-xl border border-zinc-700 bg-zinc-800/80 px-4 py-2.5 text-xs font-semibold text-zinc-200 transition hover:bg-zinc-800"
            >
              {t.backSessionBtn}
            </button>
            <button
              type="button"
              onClick={onNavigateNotifications}
              className="cursor-pointer rounded-xl border border-violet-500/40 bg-violet-500/10 px-4 py-2.5 text-xs font-semibold text-violet-300 transition hover:bg-violet-500/20"
            >
              {t.openNotificationsBtn}
            </button>
          </div>
        </div>

        <div className="mt-4 rounded-2xl border border-amber-500/30 bg-amber-500/10 px-4 py-2.5 text-xs font-semibold text-amber-200">
          {t.promoBanner}
        </div>
      </div>

      {activeSession ? (
        <div className="flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-emerald-500/30 bg-emerald-500/10 px-5 py-4">
          <div>
            <div className="text-xs font-semibold tracking-wider text-emerald-300 uppercase">
              {t.activeSessionDeliveryTitle}
            </div>
            <div className="mt-1 text-base font-extrabold text-white">
              {t.seatPrefix}
              {activeSession.placeNumber} • {activeSession.placeName}
            </div>
          </div>
          <div className="text-right">
            <div className="text-xs text-emerald-200/80">{t.hallLabel}</div>
            <div className="text-sm font-bold text-white">
              {localizeDynamicText(activeSession.zoneName, locale)}
            </div>
          </div>
        </div>
      ) : (
        <div className="rounded-2xl border border-zinc-800 bg-zinc-900/90 px-5 py-4">
          <div className="text-sm font-bold text-amber-300">
            {t.noActiveSessionTitle}
          </div>
          <p className="mt-1 text-xs text-zinc-400">{t.noActiveSessionDesc}</p>
        </div>
      )}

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

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        <div className="space-y-5 lg:col-span-8">
          <div className="flex flex-wrap gap-2">
            {CATEGORY_ORDER.map((categoryKey) => {
              const active = selectedCategory === categoryKey
              const isSpecial = categoryKey === 'dymochok'
              return (
                <button
                  key={categoryKey}
                  type="button"
                  onClick={() => setSelectedCategory(categoryKey)}
                  className={`cursor-pointer rounded-xl border px-3.5 py-2 text-xs font-bold transition ${
                    active
                      ? isSpecial
                        ? 'border-amber-400 bg-amber-500/20 text-amber-200'
                        : 'border-violet-500 bg-violet-600 text-white'
                      : isSpecial
                        ? 'border-amber-500/30 bg-amber-500/5 text-amber-300 hover:bg-amber-500/15'
                        : 'border-zinc-800 bg-zinc-900 text-zinc-300 hover:border-zinc-700 hover:text-white'
                  }`}
                >
                  {t.categories[categoryKey]}
                </button>
              )
            })}
          </div>

          {isLoadingMenu ? (
            <div className="rounded-3xl border border-zinc-800 bg-zinc-900/80 p-8 text-center text-sm text-zinc-400">
              {t.loadingMenuText}
            </div>
          ) : filteredMenu.length === 0 ? (
            <div className="rounded-3xl border border-zinc-800 bg-zinc-900/80 p-8 text-center text-sm text-zinc-400">
              {t.emptyCategoryText}
            </div>
          ) : (
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              {filteredMenu.map((item) => {
                const qty = cart[item.id] ?? 0
                return (
                  <div
                    key={item.id}
                    className={`flex flex-col justify-between overflow-hidden rounded-2xl border p-4 transition ${
                      item.isDymochok
                        ? 'border-amber-500/40 bg-gradient-to-br from-zinc-900 to-amber-950/20'
                        : 'border-zinc-800 bg-zinc-900/90'
                    }`}
                  >
                    <div>
                      <div className="relative mb-3 overflow-hidden rounded-xl border border-zinc-800 bg-zinc-950">
                        <img
                          src={resolveMenuItemPhoto(item.name, item.category)}
                          alt={item.name}
                          loading="lazy"
                          className="aspect-[16/10] w-full object-cover"
                        />
                        <div className="absolute top-2 left-2 flex flex-wrap items-center gap-1.5">
                          <span className="rounded-md border border-zinc-700/80 bg-zinc-950/85 px-2 py-0.5 text-[11px] font-semibold text-zinc-200 backdrop-blur-sm">
                            {t.categories[item.category]}
                          </span>
                          {item.isDymochok && (
                            <span className="rounded-md border border-amber-400/50 bg-amber-950/85 px-2 py-0.5 text-[10px] font-bold text-amber-300 uppercase backdrop-blur-sm">
                              {t.dymochokBadge}
                            </span>
                          )}
                        </div>
                      </div>

                      <h3 className="text-base font-bold text-white">
                        {localizeDynamicText(item.name, locale)}
                      </h3>
                      {item.description && (
                        <p className="mt-1 text-xs text-zinc-400">
                          {localizeDynamicText(item.description, locale)}
                        </p>
                      )}
                    </div>

                    <div className="mt-4 flex items-center justify-between gap-3 border-t border-zinc-800 pt-3">
                      <span className="font-mono text-lg font-extrabold text-emerald-400">
                        {item.price} {t.currencyUnit}
                      </span>

                      {!item.isAvailable ? (
                        <span className="text-xs font-medium text-zinc-500">
                          {t.unavailableLabel}
                        </span>
                      ) : qty > 0 ? (
                        <div className="flex items-center gap-2">
                          <button
                            type="button"
                            onClick={() => adjustCartQuantity(item.id, -1)}
                            className="flex h-8 w-8 cursor-pointer items-center justify-center rounded-lg border border-zinc-700 bg-zinc-800 text-sm font-bold text-white hover:bg-zinc-700"
                          >
                            −
                          </button>
                          <span className="min-w-5 text-center font-mono text-sm font-bold text-white">
                            {qty}
                          </span>
                          <button
                            type="button"
                            onClick={() => adjustCartQuantity(item.id, 1)}
                            className="flex h-8 w-8 cursor-pointer items-center justify-center rounded-lg bg-violet-600 text-sm font-bold text-white hover:bg-violet-500"
                          >
                            +
                          </button>
                        </div>
                      ) : (
                        <button
                          type="button"
                          onClick={() => adjustCartQuantity(item.id, 1)}
                          className="cursor-pointer rounded-xl bg-violet-600 px-4 py-2 text-xs font-bold text-white transition hover:bg-violet-500"
                        >
                          {t.addToCartBtn}
                        </button>
                      )}
                    </div>
                  </div>
                )
              })}
            </div>
          )}
        </div>

        <aside className="rounded-3xl border border-zinc-800 bg-zinc-900/90 p-5 shadow-xl lg:col-span-4 lg:self-start">
          <h2 className="text-lg font-extrabold text-white">{t.cartTitle}</h2>

          {activeSession && (
            <div className="mt-3 rounded-xl border border-zinc-800 bg-zinc-950 px-3.5 py-2.5 text-xs">
              <div className="text-zinc-400">{t.deliverySeatLabel}</div>
              <div className="mt-0.5 font-bold text-white">
                {t.seatPrefix}
                {activeSession.placeNumber} ({activeSession.placeName}) •{' '}
                {localizeDynamicText(activeSession.zoneName, locale)}
              </div>
            </div>
          )}

          {cartLines.length === 0 ? (
            <p className="mt-4 text-xs leading-relaxed text-zinc-400">
              {t.cartEmptyText}
            </p>
          ) : (
            <div className="mt-4 space-y-2.5">
              {cartLines.map(({ item, quantity, subtotal }) => (
                <div
                  key={item.id}
                  className="flex items-center justify-between gap-2 rounded-xl border border-zinc-800 bg-zinc-950 px-3 py-2 text-xs"
                >
                  <div className="min-w-0">
                    <div className="truncate font-semibold text-zinc-100">
                      {localizeDynamicText(item.name, locale)}
                    </div>
                    <div className="text-[11px] text-zinc-400">
                      {quantity} × {item.price} {t.currencyUnit}
                    </div>
                  </div>
                  <div className="flex items-center gap-2">
                    <span className="font-mono font-bold text-emerald-400">
                      {subtotal} {t.currencyUnit}
                    </span>
                    <button
                      type="button"
                      onClick={() => adjustCartQuantity(item.id, -quantity)}
                      aria-label="Remove"
                      className="cursor-pointer rounded-md px-1.5 py-0.5 text-zinc-400 hover:bg-zinc-800 hover:text-rose-300"
                    >
                      ✕
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}

          <div className="mt-5 border-t border-zinc-800 pt-4">
            <div className="text-xs font-semibold text-zinc-300">{t.paymentTitle}</div>
            <div className="mt-2 grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => setPaymentMethod('BALANCE')}
                className={`cursor-pointer rounded-xl border px-3 py-2.5 text-xs font-bold transition ${
                  paymentMethod === 'BALANCE'
                    ? 'border-emerald-500 bg-emerald-500/15 text-emerald-300'
                    : 'border-zinc-800 bg-zinc-950 text-zinc-400 hover:text-white'
                }`}
              >
                {t.payBalance}
              </button>
              <button
                type="button"
                onClick={() => setPaymentMethod('ON_SITE')}
                className={`cursor-pointer rounded-xl border px-3 py-2.5 text-xs font-bold transition ${
                  paymentMethod === 'ON_SITE'
                    ? 'border-violet-500 bg-violet-500/15 text-violet-300'
                    : 'border-zinc-800 bg-zinc-950 text-zinc-400 hover:text-white'
                }`}
              >
                {t.payOnSite}
              </button>
            </div>
            {paymentMethod === 'BALANCE' && (
              <div className="mt-2 text-xs text-zinc-400">
                {t.currentBalanceLabel}:{' '}
                <strong className="font-mono text-emerald-400">
                  {userBalance} {t.currencyUnit}
                </strong>
              </div>
            )}
          </div>

          <div className="mt-4 flex items-center justify-between border-t border-zinc-800 pt-4">
            <span className="text-sm font-semibold text-zinc-300">{t.totalLabel}</span>
            <span className="font-mono text-xl font-black text-white">
              {cartTotal} {t.currencyUnit}
            </span>
          </div>

          <button
            type="button"
            disabled={!activeSession || cartLines.length === 0 || isSubmitting}
            onClick={handlePlaceOrder}
            className="mt-4 w-full cursor-pointer rounded-xl bg-emerald-600 px-5 py-3 text-xs font-bold text-white shadow-lg shadow-emerald-600/20 transition hover:bg-emerald-500 disabled:cursor-not-allowed disabled:opacity-40"
          >
            {isSubmitting ? t.submittingOrderBtn : t.submitOrderBtn}
          </button>
        </aside>
      </div>

      <div className="rounded-3xl border border-zinc-800 bg-zinc-900/90 p-5 shadow-xl sm:p-7">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="text-xl font-extrabold text-white">{t.ordersTitle}</h2>
            <p className="mt-0.5 text-xs text-zinc-400">{t.ordersSubtitle}</p>
          </div>
        </div>

        {orders.length === 0 ? (
          <p className="mt-4 text-xs text-zinc-400">{t.ordersEmptyText}</p>
        ) : (
          <div className="mt-4 grid grid-cols-1 gap-4 md:grid-cols-2">
            {orders.map((order) => {
              const stepIdx = ORDER_STATUS_INDEX[order.status]
              return (
                <div
                  key={order.id}
                  className="rounded-2xl border border-zinc-800 bg-zinc-950 p-4"
                >
                  <div className="flex items-start justify-between gap-3">
                    <div>
                      <div className="text-xs text-zinc-400">
                        {new Date(order.createdAt).toLocaleString(
                          locale === 'en' ? 'en-US' : 'uk-UA',
                          {
                            day: '2-digit',
                            month: '2-digit',
                            hour: '2-digit',
                            minute: '2-digit',
                          },
                        )}
                      </div>
                      {(order.placeName || order.placeNumber) && (
                        <div className="mt-0.5 text-xs font-semibold text-zinc-200">
                          {order.placeName ?? `${t.seatPrefix}${order.placeNumber}`}
                          {order.zoneName
                            ? ` • ${localizeDynamicText(order.zoneName, locale)}`
                            : ''}
                        </div>
                      )}
                    </div>

                    <span className="font-mono text-base font-extrabold text-emerald-400">
                      {order.totalAmount} {t.currencyUnit}
                    </span>
                  </div>

                  {order.items.length > 0 && (
                    <ul className="mt-3 space-y-1 border-t border-zinc-800/80 pt-2.5 text-xs text-zinc-300">
                      {order.items.map((line, idx) => (
                        <li
                          key={`${order.id}-${line.productId}-${idx}`}
                          className="flex justify-between gap-2"
                        >
                          <span className="truncate">
                            {localizeDynamicText(line.name, locale)} × {line.quantity}
                          </span>
                          <span className="font-mono text-zinc-400">
                            {line.subtotal} {t.currencyUnit}
                          </span>
                        </li>
                      ))}
                    </ul>
                  )}

                  <div className="mt-4 grid grid-cols-3 gap-1.5">
                    {ORDER_STATUS_STEPS.map((statusKey, idx) => {
                      const reached = idx <= stepIdx
                      const isCurrent = idx === stepIdx
                      return (
                        <div
                          key={statusKey}
                          className={`rounded-lg border px-2 py-1.5 text-center text-[11px] font-bold ${
                            isCurrent
                              ? statusKey === 'issued'
                                ? 'border-emerald-500/60 bg-emerald-500/20 text-emerald-300'
                                : 'border-violet-500/60 bg-violet-500/20 text-violet-200'
                              : reached
                                ? 'border-zinc-700 bg-zinc-800/80 text-zinc-200'
                                : 'border-zinc-800 bg-zinc-900/50 text-zinc-500'
                          }`}
                        >
                          {t.statusLabels[statusKey]}
                        </div>
                      )
                    })}
                  </div>
                </div>
              )
            })}
          </div>
        )}
      </div>
    </section>
  )
}
