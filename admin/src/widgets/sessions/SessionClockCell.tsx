import { useNow } from "../../hooks/useNow";
import type { Session } from "../../services/sessions/sessions.types";
import { formatClock, isSessionPaused, sessionClock } from "./sessions.labels";

//Each cell ticks by itself, so the table and its open modals are not re-rendered every second.
//A paused session does not tick: its clock is frozen (see sessionClock).
export function SessionClockCell({ session, field }: { session: Session; field: "elapsed" | "remaining" }) {
    const now = useNow(1000, !isSessionPaused(session));
    const clock = sessionClock(session, now);
    const value = field === "elapsed" ? clock.elapsedSec : clock.remainingSec;

    return <span className="tabular-nums">{value === null ? "—" : formatClock(value)}</span>;
}
