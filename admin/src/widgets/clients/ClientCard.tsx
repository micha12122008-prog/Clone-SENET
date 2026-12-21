import { useCallback, useState } from "react";
import { Button, QueryState, StatusBadge, Table, type Column } from "../../ui";
import { useBalanceJournal } from "../../hooks/balance/balance.hooks";
import { useClientProfile } from "../../hooks/clients/clients.hooks";
import { useClientSessions } from "../../hooks/sessions/sessions.hooks";
import type { AdminTopUpResult, BalanceEntry } from "../../services/balance/balance.types";
import type { ClientProfile } from "../../services/clients/clients.types";
import type { Session } from "../../services/sessions/sessions.types";
import { ActionError, SectionHeader } from "../zones/SectionHeader";
import { TopUpModal } from "./TopUpModal";
import {
    SESSION_STATUS_LABEL,
    SESSION_STATUS_TONE,
    clientFullName,
    errorText,
    formatDateTime,
    formatMinutes,
    formatUah,
    sessionCost,
    sessionMinutes,
} from "./clients.labels";

const HISTORY_LIMIT = 20;

const sessionColumns: Column<Session>[] = [
    { key: "start", header: "Початок", render: (s) => formatDateTime(s.startTime) },
    { key: "place", header: "Місце / зал", render: (s) => `${s.computerName} · ${s.zoneName}` },
    { key: "tariff", header: "Тариф", render: (s) => s.tariffName },
    { key: "minutes", header: "Зіграно", render: (s) => formatMinutes(sessionMinutes(s)) },
    { key: "cost", header: "Вартість", render: (s) => formatUah(sessionCost(s)) },
    {
        key: "status",
        header: "Статус",
        render: (s) => <StatusBadge tone={SESSION_STATUS_TONE[s.status]}>{SESSION_STATUS_LABEL[s.status]}</StatusBadge>,
    },
];

const signedUah = (amount: number): string => `${amount > 0 ? "+" : ""}${formatUah(amount)}`;

//The balance_ledger of this client: the cash top-up of the desk lands here together with the training top-ups and the charges
const ledgerColumns: Column<BalanceEntry>[] = [
    { key: "time", header: "Час", render: (e) => formatDateTime(e.createdAt) },
    {
        key: "kind",
        header: "Операція",
        render: (e) =>
            e.amount >= 0 ? (
                <StatusBadge tone="success">{e.isCashAdmin ? "Поповнення (каса)" : "Поповнення"}</StatusBadge>
            ) : e.type === "STORE_PURCHASE" ? (
                <StatusBadge tone="warning">Замовлення в барі</StatusBadge>
            ) : (
                <StatusBadge tone="danger">Списання</StatusBadge>
            ),
    },
    {
        key: "amount",
        header: "Сума",
        render: (e) => <span className={e.amount >= 0 ? "text-green-700" : "text-red-700"}>{signedUah(e.amount)}</span>,
    },
    { key: "after", header: "Баланс після", render: (e) => formatUah(e.balanceAfter) },
];

interface ClientCardProps {
    //The search result the admin clicked: it is shown at once, the card then refreshes it from GET /users/:id
    client: ClientProfile;
}

//The card of a found client: contacts and balance, the cash top-up, the session history and the balance operations
export function ClientCard({ client: found }: ClientCardProps) {
    const [topUpOpen, setTopUpOpen] = useState(false);
    const [notice, setNotice] = useState<string | null>(null);

    const profileQuery = useClientProfile(found.id);
    const sessionsQuery = useClientSessions(found.id);
    const ledgerQuery = useBalanceJournal(found.id);

    const client = profileQuery.data ?? found;

    const closeTopUp = useCallback(() => setTopUpOpen(false), []);//stable: Modal re-subscribes its effects (and focus) when onClose changes

    const handleTopUpDone = (result: AdminTopUpResult) =>
        setNotice(`Баланс поповнено на ${formatUah(result.addedAmount)}. Новий баланс: ${formatUah(result.balanceAfter)}.`);

    return (
        <article className="flex flex-col gap-6 rounded-lg border border-gray-200 bg-white p-5">
            <header className="flex flex-wrap items-start justify-between gap-4">
                <div className="flex flex-col gap-1">
                    <h2 className="text-xl font-semibold text-gray-900">{client.username}</h2>
                    <p className="text-sm text-gray-600">
                        {clientFullName(client)} · {client.phone || "телефон не вказано"} · {client.email || "email не вказано"}
                    </p>
                    <p className="text-xs text-gray-500">Загалом у клубі: {formatMinutes(client.totalPlayTimeMinutes)}</p>
                </div>

                <div className="flex flex-col items-end gap-2">
                    <span className="text-xs uppercase tracking-wide text-gray-500">Баланс</span>
                    <span className="text-2xl font-semibold text-gray-900">{formatUah(client.balance)}</span>
                    <Button
                        size="sm"
                        onClick={() => {
                            setNotice(null);
                            setTopUpOpen(true);
                        }}
                    >
                        Поповнити готівкою
                    </Button>
                </div>
            </header>

            {notice && <p className="rounded-lg bg-green-50 px-3 py-2 text-sm text-green-800">{notice}</p>}
            {profileQuery.isError && <ActionError message={errorText(profileQuery.error)} />}

            <section className="flex flex-col gap-3">
                <SectionHeader
                    title="Історія сесій"
                    isLoading={sessionsQuery.isLoading}
                    isFetching={sessionsQuery.isFetching}
                    onRefresh={() => void sessionsQuery.refetch()}
                />
                <QueryState query={sessionsQuery}>
                    {(sessions) => (
                        <>
                            <Table
                                columns={sessionColumns}
                                data={sessions.slice(0, HISTORY_LIMIT)}
                                getRowId={(s) => s.id}
                                emptyText="У цього клієнта ще не було сесій"
                            />
                            {sessions.length > HISTORY_LIMIT && (
                                <p className="text-xs text-gray-500">
                                    Показано останні {HISTORY_LIMIT} з {sessions.length} сесій.
                                </p>
                            )}
                        </>
                    )}
                </QueryState>
            </section>

            <section className="flex flex-col gap-3">
                <SectionHeader
                    title="Операції з балансом"
                    isLoading={ledgerQuery.isLoading}
                    isFetching={ledgerQuery.isFetching}
                    onRefresh={() => void ledgerQuery.refetch()}
                />
                <QueryState query={ledgerQuery}>
                    {(page) => <Table columns={ledgerColumns} data={page.items} getRowId={(e) => e.id} emptyText="Операцій ще немає" />}
                </QueryState>
            </section>

            {topUpOpen && <TopUpModal client={client} onClose={closeTopUp} onDone={handleTopUpDone} />}
        </article>
    );
}
