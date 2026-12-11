import { useNow } from "../../hooks/useNow";
import type { Session } from "../../services/sessions/sessions.types";
import { formatClock, isSessionPaused, sessionClock } from "./sessions.labels";

interface SessionClockCellProps {
    session: Session;
    field: "elapsed" | "remaining";
    snapshotAtMs: number;//when the list was loaded (query.dataUpdatedAt)
}

//Each cell ticks by itself, so the table and its open modals are not re-rendered every second.
//A paused session does not tick: the server froze its clock.
export function SessionClockCell({ session, field, snapshotAtMs }: SessionClockCellProps) {
    const now = useNow(1000, !isSessionPaused(session));
    const clock = sessionClock(session, now, snapshotAtMs);
    const value = field === "elapsed" ? clock.elapsedSec : clock.remainingSec;

    return <span className="tabular-nums">{value === null ? "—" : formatClock(value)}</span>;
}
