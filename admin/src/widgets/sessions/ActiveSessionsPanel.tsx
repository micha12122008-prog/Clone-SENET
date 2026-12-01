import { useCallback, useState } from "react";
import { Button, QueryState, StatusBadge, Table, type Column } from "../../ui";
import { usePlaces } from "../../hooks/places/places.hooks";
import { useActiveSessions, usePauseSession, useResumeSession } from "../../hooks/sessions/sessions.hooks";
import type { Session } from "../../services/sessions/sessions.types";
import { ActionError, SectionHeader } from "../zones/SectionHeader";
import { SessionClockCell } from "./SessionClockCell";
import { SessionExtendModal } from "./SessionExtendModal";
import { SessionRelocateModal } from "./SessionRelocateModal";
import { SessionStopModal } from "./SessionStopModal";
import {
    SESSION_STATUS_LABEL,
    SESSION_STATUS_TONE,
    errorText,
    formatUah,
    isSessionPaused,
    sessionClientLabel,
    sessionCost,
} from "./sessions.labels";

type ModalKind = "stop" | "extend" | "relocate";

interface ActiveSessionsPanelProps {
    zoneId: string;
    onOpenReceipt: (sessionId: string) => void;
}

//Live sessions of the hall: timer, cost and the actions pause / add time / relocate / stop
export function ActiveSessionsPanel({ zoneId, onOpenReceipt }: ActiveSessionsPanelProps) {
    //The modal keeps only the id: the session itself is always taken from the fresh list
    const [modal, setModal] = useState<{ kind: ModalKind; sessionId: string } | null>(null);
    const [actionError, setActionError] = useState<string | null>(null);

    const query = useActiveSessions();
    const placesQuery = usePlaces();
    const pause = usePauseSession();
    const resume = useResumeSession();

    const sessions = query.data ?? [];

    //The zone filter: the zone comes either with the session or from its place
    const zoneByPlace = new Map((placesQuery.data ?? []).map((place): [string, string] => [place.id, place.zoneId]));
    const inZone = (session: Session) =>
        !zoneId || (session.zoneId ?? (session.computerId ? zoneByPlace.get(session.computerId) : undefined)) === zoneId;

    const togglePause = (session: Session) => {
        setActionError(null);
        const mutation = isSessionPaused(session) ? resume : pause;
        mutation.mutate(session.id, { onError: (e) => setActionError(errorText(e)) });
    };

    const isToggling = (id: string) =>
        (pause.isPending && pause.variables === id) || (resume.isPending && resume.variables === id);

    const columns: Column<Session>[] = [
        { key: "place", header: "Місце", render: (s) => s.computerName },
        { key: "client", header: "Клієнт", render: sessionClientLabel },
        { key: "tariff", header: "Тариф", render: (s) => s.tariffName ?? "—" },
        {
            key: "status",
            header: "Статус",
            render: (s) => {
                const status = isSessionPaused(s) ? "PAUSED" : s.status;
                return <StatusBadge tone={SESSION_STATUS_TONE[status] ?? "neutral"}>{SESSION_STATUS_LABEL[status] ?? status}</StatusBadge>;
            },
        },
        { key: "elapsed", header: "Минуло", render: (s) => <SessionClockCell session={s} field="elapsed" /> },
        { key: "remaining", header: "Залишок", render: (s) => <SessionClockCell session={s} field="remaining" /> },
        {
            key: "cost",
            header: "Вартість",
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
                <span className="flex justify-end gap-2">
                    <Button variant="ghost" size="sm" loading={isToggling(s.id)} onClick={() => togglePause(s)}>
                        {isSessionPaused(s) ? "Продовжити" : "Пауза"}
                    </Button>
                    <Button variant="ghost" size="sm" onClick={() => setModal({ kind: "extend", sessionId: s.id })}>
                        + Час
                    </Button>
                    <Button variant="ghost" size="sm" onClick={() => setModal({ kind: "relocate", sessionId: s.id })}>
                        Пересадити
                    </Button>
                    <Button variant="ghost" size="sm" onClick={() => setModal({ kind: "stop", sessionId: s.id })}>
                        Стоп
                    </Button>
                </span>
            ),
        },
    ];

    const target = modal ? sessions.find((s) => s.id === modal.sessionId) : undefined;
    const closeModal = useCallback(() => setModal(null), []);//stable: Modal re-subscribes its effects (and focus) when onClose changes

    return (
        <section className="flex flex-col gap-4">
            <SectionHeader
                title="Активні сесії"
                isLoading={query.isLoading}
                isFetching={query.isFetching}
                onRefresh={() => void query.refetch()}
            />

            <ActionError message={actionError} />

            <QueryState query={query}>
                {(items) => (
                    <Table
                        columns={columns}
                        data={items.filter(inZone)}
                        getRowId={(s) => s.id}
                        emptyText="Активних сесій немає"
                    />
                )}
            </QueryState>

            {target && modal?.kind === "stop" && (
                <SessionStopModal
                    session={target}
                    onClose={closeModal}
                    onStopped={(id) => {
                        closeModal();
                        onOpenReceipt(id);
                    }}
                />
            )}
            {target && modal?.kind === "extend" && <SessionExtendModal session={target} onClose={closeModal} />}
            {target && modal?.kind === "relocate" && <SessionRelocateModal session={target} onClose={closeModal} />}
        </section>
    );
}
