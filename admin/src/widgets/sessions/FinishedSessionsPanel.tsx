import { Button, QueryState, Table, type Column } from "../../ui";
import { useFinishedSessions } from "../../hooks/sessions/sessions.hooks";
import type { Session } from "../../services/sessions/sessions.types";
import { SectionHeader } from "../zones/SectionHeader";
import { formatDateTime, formatUah, sessionClientLabel, sessionCost } from "./sessions.labels";

const LAST_COUNT = 20;

//Last finished sessions: the receipt can be opened again for print or CSV
//[BLIND-W5] The journal stub has no place id, so this list is not filtered by the zone
export function FinishedSessionsPanel({ onOpenReceipt }: { onOpenReceipt: (sessionId: string) => void }) {
    const query = useFinishedSessions();

    const columns: Column<Session>[] = [
        { key: "place", header: "Місце", render: (s) => s.computerName },
        { key: "client", header: "Клієнт", render: sessionClientLabel },
        { key: "tariff", header: "Тариф", render: (s) => s.tariffName ?? "—" },
        { key: "start", header: "Початок", render: (s) => formatDateTime(s.startTime) },
        { key: "end", header: "Кінець", render: (s) => (s.actualEndTime ? formatDateTime(s.actualEndTime) : "—") },
        {
            key: "cost",
            header: "Сума",
            render: (s) => {
                const cost = sessionCost(s);
                return cost === undefined ? "—" : formatUah(cost);
            },
        },
        {
            key: "actions",
            header: "",
            className: "text-right",
            render: (s) => (
                <Button variant="ghost" size="sm" onClick={() => onOpenReceipt(s.id)}>
                    Чек
                </Button>
            ),
        },
    ];

    return (
        <section className="flex flex-col gap-4">
            <SectionHeader
                title="Завершені сесії"
                isLoading={query.isLoading}
                isFetching={query.isFetching}
                onRefresh={() => void query.refetch()}
            />

            <QueryState query={query}>
                {(sessions) => (
                    <Table
                        columns={columns}
                        data={sessions.slice(0, LAST_COUNT)}
                        getRowId={(s) => s.id}
                        emptyText="Завершених сесій ще немає"
                    />
                )}
            </QueryState>
        </section>
    );
}
