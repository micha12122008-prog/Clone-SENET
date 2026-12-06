import { useEffect, useState, type FormEvent } from 'react'
import { fetchMyBalanceLedger, topUpClientBalance } from '../api/sessionsApi'
import {
  localizeDynamicText,
  localizePaymentMethod,
} from '../i18n/localizeDynamicText'
import { SHELL_LABELS, type ShellLocale } from '../i18n/shellLabels'
import type { AuthSession } from '../types/auth'
import { PAYMENT_METHODS, type PaymentMethod } from '../types/openapi'
import type { BalanceLedgerEntryDto } from '../types/session'

interface ClientCabinetViewProps {
  locale?: ShellLocale
  session: AuthSession
  onLogout: () => void
  onBalanceUpdated?: (newBalance: number) => void
}

const PRESET_TOP_UP_AMOUNTS = [100, 200, 500] as const

const CABINET_BALANCE_TEXT = {
  uk: {
    topUpTitle: 'Поповнення балансу (навчальна операція)',
    topUpSubtitle:
      'Записується в єдиний журнал балансу клубу без зовнішнього платіжного шлюзу.',
    amountLabel: 'Сума поповнення (грн)',
    methodLabel: 'Спосіб поповнення',
    submitTopUpBtn: 'Поповнити баланс',
    submittingTopUpBtn: 'Поповнення...',
    ledgerTitle: 'Історія балансу',
    ledgerEmpty: 'Записів у журналі балансу поки немає.',
    currencyUnit: 'грн',
  },
  en: {
    topUpTitle: 'Balance Top-Up (Educational Operation)',
    topUpSubtitle:
      'Recorded directly in the unified club balance ledger without an external payment gateway.',
    amountLabel: 'Top-Up Amount (UAH)',
    methodLabel: 'Payment Method',
    submitTopUpBtn: 'Top Up Balance',
    submittingTopUpBtn: 'Processing...',
    ledgerTitle: 'Balance History',
    ledgerEmpty: 'No balance ledger entries yet.',
    currencyUnit: 'UAH',
  },
} as const

export function ClientCabinetView({
  locale = 'uk',
  session,
  onLogout,
  onBalanceUpdated,
}: ClientCabinetViewProps) {
  const t = SHELL_LABELS[locale]
  const bt = CABINET_BALANCE_TEXT[locale]
  const { user, accessToken } = session

  const [amount, setAmount] = useState<number>(200)
  const [method, setMethod] = useState<PaymentMethod>('картка')
  const [isToppingUp, setIsToppingUp] = useState<boolean>(false)
  const [ledger, setLedger] = useState<BalanceLedgerEntryDto[]>([])
  const [statusNote, setStatusNote] = useState<string | null>(null)
  const [errorNote, setErrorNote] = useState<string | null>(null)

  useEffect(() => {
    let mounted = true
    fetchMyBalanceLedger()
      .then((entries) => {
        if (mounted) {
          setLedger(entries)
        }
      })
      .catch(() => {
        if (mounted) {
          setLedger([])
        }
      })
    return () => {
      mounted = false
    }
  }, [])

  const handleTopUp = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault()
    if (!Number.isFinite(amount) || amount < 10) {
      return
    }

    setErrorNote(null)
    setStatusNote(null)
    setIsToppingUp(true)

    try {
      const res = await topUpClientBalance({ amount, method })
      const updatedBalance =
        res.newBalance ?? Number(user.balance ?? 0) + res.addedAmount
      onBalanceUpdated?.(updatedBalance)
      setStatusNote(localizeDynamicText(res.message, locale))

      const refreshedLedger = await fetchMyBalanceLedger().catch(() => null)
      if (refreshedLedger) {
        setLedger(refreshedLedger)
      }
    } catch (err) {
      setErrorNote(
        err instanceof Error ? err.message : 'Не вдалося поповнити баланс',
      )
    } finally {
      setIsToppingUp(false)
    }
  }

  return (
    <section
      aria-label={t.cabinetAria}
      className="mx-auto flex w-full max-w-4xl flex-col gap-6 py-4 sm:py-8"
    >
      <div className="rounded-3xl border border-zinc-800 bg-zinc-900/90 p-6 shadow-2xl sm:p-8">
        <div className="flex flex-wrap items-start justify-between gap-4 border-b border-zinc-800 pb-5">
          <div>
            <span className="inline-block rounded-lg border border-emerald-500/30 bg-emerald-500/10 px-3 py-1 text-xs font-semibold text-emerald-300">
              {t.cabinetBadgePrefix} {user.role.toLowerCase()}
            </span>
            <h2 className="mt-3 text-2xl font-bold text-white sm:text-3xl">
              {t.cabinetWelcomePrefix} {user.username || user.firstName || user.login}!
            </h2>
            <p className="mt-1.5 text-sm text-zinc-400">
              {t.cabinetSubtitlePrefix}{' '}
              <code className="text-violet-300">Authorization: Bearer</code>.
            </p>
          </div>

          <button
            type="button"
            onClick={onLogout}
            className="cursor-pointer rounded-xl border border-rose-500/40 bg-rose-500/10 px-4 py-2.5 text-xs font-semibold text-rose-200 transition hover:bg-rose-500/20"
          >
            {t.cabinetLogoutBtn}
          </button>
        </div>

        <div className="mt-6 grid grid-cols-1 gap-4 sm:grid-cols-3">
          <div className="rounded-2xl border border-zinc-800 bg-zinc-950 p-4">
            <div className="text-xs text-zinc-400">{t.cabinetNicknameLabel}</div>
            <div className="mt-1 text-base font-bold text-white">
              {user.username || '—'}
              {user.firstName ? ` (${user.firstName})` : ''}
            </div>
            <div className="mt-1 text-xs text-zinc-400">Lvl {user.level ?? 1}</div>
          </div>

          <div className="rounded-2xl border border-zinc-800 bg-zinc-950 p-4">
            <div className="text-xs text-zinc-400">{t.cabinetContactsLabel}</div>
            <div className="mt-1 truncate text-sm font-semibold text-white">
              {user.email || '—'}
            </div>
            <div className="mt-1 text-xs text-zinc-400">{user.phone || '—'}</div>
          </div>

          <div className="rounded-2xl border border-zinc-800 bg-zinc-950 p-4">
            <div className="text-xs text-zinc-400">{t.cabinetBalanceLabel}</div>
            <div className="mt-1 text-lg font-extrabold text-emerald-400">
              {user.balance ?? 0} {bt.currencyUnit}
            </div>
            <div className="mt-1 text-xs text-zinc-400">ID: {user.id.slice(0, 12)}...</div>
          </div>
        </div>

        <div className="mt-6 grid grid-cols-1 gap-6 lg:grid-cols-12">
          <form
            onSubmit={handleTopUp}
            className="rounded-2xl border border-zinc-800 bg-zinc-950 p-5 lg:col-span-6"
          >
            <h3 className="text-base font-bold text-white">{bt.topUpTitle}</h3>
            <p className="mt-1 text-xs text-zinc-400">{bt.topUpSubtitle}</p>

            {errorNote && (
              <div className="mt-3 rounded-xl border border-rose-500/40 bg-rose-500/10 px-3 py-2 text-xs text-rose-200">
                {errorNote}
              </div>
            )}
            {statusNote && (
              <div className="mt-3 rounded-xl border border-emerald-500/40 bg-emerald-500/10 px-3 py-2 text-xs text-emerald-200">
                {statusNote}
              </div>
            )}

            <div className="mt-4">
              <label
                htmlFor="cabinet-topup-amount"
                className="block text-xs font-medium text-zinc-300"
              >
                {bt.amountLabel}
              </label>
              <div className="mt-2 flex flex-wrap gap-2">
                {PRESET_TOP_UP_AMOUNTS.map((presetVal) => (
                  <button
                    key={presetVal}
                    type="button"
                    onClick={() => setAmount(presetVal)}
                    className={`cursor-pointer rounded-xl border px-3.5 py-1.5 font-mono text-xs font-bold transition ${
                      amount === presetVal
                        ? 'border-violet-500 bg-violet-600 text-white'
                        : 'border-zinc-800 bg-zinc-900 text-zinc-300 hover:border-zinc-700'
                    }`}
                  >
                    +{presetVal} {bt.currencyUnit}
                  </button>
                ))}
              </div>
              <input
                id="cabinet-topup-amount"
                type="number"
                min={10}
                step={10}
                value={amount}
                onChange={(e) => setAmount(Number(e.target.value))}
                className="mt-2.5 w-full rounded-xl border border-zinc-700 bg-zinc-900 px-3.5 py-2.5 font-mono text-sm font-bold text-white focus:border-violet-500 focus:outline-none"
              />
            </div>

            <div className="mt-4">
              <div className="text-xs font-medium text-zinc-300">{bt.methodLabel}</div>
              <div className="mt-2 flex flex-wrap gap-2">
                {PAYMENT_METHODS.map((pm) => (
                  <button
                    key={pm}
                    type="button"
                    onClick={() => setMethod(pm)}
                    className={`cursor-pointer rounded-xl border px-3.5 py-1.5 text-xs font-bold transition ${
                      method === pm
                        ? 'border-emerald-500 bg-emerald-600 text-white'
                        : 'border-zinc-800 bg-zinc-900 text-zinc-300 hover:border-zinc-700'
                    }`}
                  >
                    {localizePaymentMethod(pm, locale)}
                  </button>
                ))}
              </div>
            </div>

            <button
              type="submit"
              disabled={isToppingUp}
              className="mt-5 w-full cursor-pointer rounded-xl bg-emerald-600 px-5 py-3 text-xs font-bold text-white shadow-lg shadow-emerald-600/20 transition hover:bg-emerald-500 disabled:opacity-50"
            >
              {isToppingUp ? bt.submittingTopUpBtn : bt.submitTopUpBtn}
            </button>
          </form>

          <div className="rounded-2xl border border-zinc-800 bg-zinc-950 p-5 lg:col-span-6">
            <h3 className="text-base font-bold text-white">{bt.ledgerTitle}</h3>
            <div className="mt-3 max-h-64 space-y-2.5 overflow-y-auto pr-1">
              {ledger.length > 0 ? (
                ledger.map((entry) => (
                  <div
                    key={entry.id}
                    className="flex items-center justify-between gap-3 rounded-xl border border-zinc-800/80 bg-zinc-900/80 px-3.5 py-2.5 text-xs"
                  >
                    <div>
                      <div className="font-semibold text-zinc-200">
                        {localizeDynamicText(entry.description, locale)}
                      </div>
                      <div className="mt-0.5 text-[11px] text-zinc-400">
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
                      className={`font-mono text-sm font-extrabold ${
                        entry.amount >= 0 ? 'text-emerald-400' : 'text-rose-400'
                      }`}
                    >
                      {entry.amount >= 0 ? `+${entry.amount}` : entry.amount}{' '}
                      {bt.currencyUnit}
                    </span>
                  </div>
                ))
              ) : (
                <div className="rounded-xl border border-zinc-800/70 bg-zinc-900/50 p-4 text-center text-xs text-zinc-400">
                  {bt.ledgerEmpty}
                </div>
              )}
            </div>
          </div>
        </div>

        <div className="mt-5 rounded-2xl border border-zinc-800 bg-zinc-950 p-4">
          <div className="text-xs font-semibold text-zinc-400">{t.cabinetTokenLabel}</div>
          <div className="mt-1.5 break-all rounded-lg bg-zinc-900 px-3 py-2 font-mono text-xs text-violet-300">
            {accessToken}
          </div>
        </div>
      </div>
    </section>
  )
}
