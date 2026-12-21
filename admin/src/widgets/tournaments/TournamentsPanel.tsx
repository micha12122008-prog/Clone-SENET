import { useCallback, useState } from "react";
import { Button, QueryState, Select, StatusBadge, Table, type Column } from "../../ui";
import { useTournaments } from "../../hooks/tournaments/tournaments.hooks";
import type { Tournament } from "../../services/tournaments/tournaments.types";
import { SectionHeader } from "../zones/SectionHeader";
import { TournamentFormModal } from "./TournamentFormModal";
import { TournamentMatchesModal } from "./TournamentMatchesModal";
import {
    STATUS_LABEL,
    STATUS_TONE,
    TOURNAMENT_GAMES,
    TOURNAMENT_STATUSES,
    entryFeeLabel,
    formatDateTime,
    formatLabel,
    formatUah,
    gameLabel,
    isHttpUrl,
} from "./tournaments.labels";

//Week 7: the list of tournaments of the club. The admin creates a tournament here and opens its match list to write winners.
export function TournamentsPanel() {
    const [game, setGame] = useState("");
    const [status, setStatus] = useState("");
    const [creating, setCreating] = useState(false);
    const [openedId, setOpenedId] = useState<string | null>(null);

    const query = useTournaments();

    const closeCreate = useCallback(() => setCreating(false), []);//stable: Modal re-subscribes its effects (and focus) when onClose changes
    const closeOpened = useCallback(() => setOpenedId(null), []);

    const columns: Column<Tournament>[] = [
        {
            key: "title",
            header: "Турнір",
            render: (t) => (
                <span className="flex flex-col">
                    <span className="font-medium">{t.title}</span>
                    <span className="text-xs text-gray-500">{gameLabel(t.game)}</span>
                </span>
            ),
        },
        { key: "format", header: "Формат", render: formatLabel },
        { key: "start", header: "Початок", render: (t) => (t.startTime ? formatDateTime(t.startTime) : "—") },
        { key: "prize", header: "Призовий фонд", render: (t) => formatUah(t.prizePool) },
        { key: "fee", header: "Внесок", render: entryFeeLabel },
        { key: "slots", header: "Слоти", render: (t) => `${t.applicationsCount} / ${t.maxSlots}` },
        {
            key: "stream",
            header: "Стрім",
            render: (t) =>
                t.streamUrl && isHttpUrl(t.streamUrl) ? (
                    <a href={t.streamUrl} target="_blank" rel="noopener noreferrer" className="text-blue-600 hover:underline">
                        Відкрити
                    </a>
                ) : (
                    "—"
                ),
        },
        {
            key: "status",
            header: "Статус",
            render: (t) => <StatusBadge tone={STATUS_TONE[t.status]}>{STATUS_LABEL[t.status]}</StatusBadge>,
        },
        {
            key: "actions",
            header: "",
            className: "text-right",
            render: (t) => (
                <Button variant="secondary" size="sm" onClick={() => setOpenedId(t.id)}>
                    Матчі ({t.matchesCount})
                </Button>
            ),
        },
    ];

    return (
        <section className="flex flex-col gap-4">
            <SectionHeader
                title="Список турнірів"
                isLoading={query.isLoading}
                isFetching={query.isFetching}
                onRefresh={() => void query.refetch()}
            >
                <Button size="sm" onClick={() => setCreating(true)}>
                    Створити турнір
                </Button>
            </SectionHeader>

            <div className="grid max-w-md gap-3 sm:grid-cols-2">
                <Select aria-label="Фільтр за грою" value={game} onChange={(e) => setGame(e.target.value)}>
                    <option value="">Усі ігри</option>
                    {TOURNAMENT_GAMES.map((code) => (
                        <option key={code} value={code}>
                            {gameLabel(code)}
                        </option>
                    ))}
                </Select>
                <Select aria-label="Фільтр за статусом" value={status} onChange={(e) => setStatus(e.target.value)}>
                    <option value="">Усі статуси</option>
                    {TOURNAMENT_STATUSES.map((code) => (
                        <option key={code} value={code}>
                            {STATUS_LABEL[code]}
                        </option>
                    ))}
                </Select>
            </div>

            <QueryState query={query}>
                {(items) => (
                    <Table
                        columns={columns}
                        data={items.filter((t) => (!game || t.game === game) && (!status || t.status === status))}
                        getRowId={(t) => t.id}
                        emptyText="Турнірів ще немає"
                    />
                )}
            </QueryState>

            {creating && <TournamentFormModal onClose={closeCreate} />}
            {openedId && <TournamentMatchesModal tournamentId={openedId} onClose={closeOpened} />}
        </section>
    );
}
