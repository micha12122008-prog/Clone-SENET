import { QueryState, StatusBadge, Table, type Column } from "../../ui";
import { useBalanceJournal } from "../../hooks/balance/balance.hooks";
import type { BalanceEntry } from "../../services/balance/balance.types";
import { SectionHeader } from "../zones/SectionHeader";
import { formatDateTime, formatUah } from "./bar.labels";

//Top-ups are positive, charges (sessions and, from week 6, orders paid from the balance) are negative
const signedUah = (amount: number): string => `${amount > 0 ? "+" : ""}${formatUah(amount)}`;

const columns: Column<BalanceEntry>[] = [
    { key: "time", header: "Час", render: (e) => formatDateTime(e.createdAt) },
    { key: "client", header: "Клієнт", render: (e) => e.username ?? "—" },
    {
        key: "kind",
        header: "Операція",
        //Top-up by the sign; a charge for a bar order has its own type STORE_PURCHASE (other charges stay "Списання")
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
    { key: "description", header: "Опис", render: (e) => e.description },
];

//The balance journal of week 5 (balance_ledger): here the admin checks that an order paid from the balance was charged
export function BalanceJournalPanel() {
    const query = useBalanceJournal();

    return (
        <section className="flex flex-col gap-4">
            <SectionHeader
                title="Журнал балансу"
                isLoading={query.isLoading}
                isFetching={query.isFetching}
                onRefresh={() => void query.refetch()}
            />

            <QueryState query={query}>
                {(page) => (
                    <>
                        <Table columns={columns} data={page.items} getRowId={(e) => e.id} emptyText="Операцій ще немає" />
                        {page.total > page.items.length && (
                            <p className="text-xs text-gray-500">
                                Показано останні {page.items.length} з {page.total} операцій.
                            </p>
                        )}
                    </>
                )}
            </QueryState>
        </section>
    );
}
