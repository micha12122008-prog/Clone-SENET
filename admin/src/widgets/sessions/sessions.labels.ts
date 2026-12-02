import type { BadgeTone } from "../../ui";
import type { PaymentMethod, Session, SessionStatus } from "../../services/sessions/sessions.types";
export { errorText, formatDateTime, formatUah } from "../zones/zones.labels";//Formatters and errorText are already in the zones — no need to duplicate

export const SESSION_STATUS_LABEL: Record<SessionStatus, string> = {
    ACTIVE: "Іде",
    PAUSED: "Пауза",
    FINISHED: "Завершено",
};

export const SESSION_STATUS_TONE: Record<SessionStatus, BadgeTone> = {
    ACTIVE: "success",
    PAUSED: "warning",
    FINISHED: "neutral",
};

//Payment methods from the TT: cash, a mark "card" (no acquiring, no gateway) and the balance
export const PAYMENT_METHOD_LABEL: Record<PaymentMethod, string> = {
    CASH: "Готівка",
    CARD: "Картка (позначка)",
    BALANCE: "Баланс",
};

export const PAYMENT_METHODS = Object.keys(PAYMENT_METHOD_LABEL) as PaymentMethod[];

export const EXTEND_PRESETS = [15, 30, 60] as const;
export const MAX_EXTEND_MINUTES = 720;

export const GUEST_LABEL = "Гість";

//For a guest session the backend sends username "Гість" itself
export const sessionClientLabel = (session: Session): string => session.username || GUEST_LABEL;

export const isSessionPaused = (session: Session): boolean => session.isPaused;

//A balance payment is possible only for a session with a registered client (guest: userId is null, but username is still "Гість")
export const hasClient = (session: Session): boolean => session.userId !== null;

export interface SessionClock {
    elapsedSec: number;
    remainingSec: number | null;//null — the planned end is unknown
}

//The only place that calculates the timer. The server snapshot (elapsedSeconds / remainingSeconds) is frozen while the session is paused;
//for a running session the seconds that passed since the snapshot was loaded (`snapshotAtMs`) are added locally.
//That way the clock does not depend on the difference between the browser and the server time.
export function sessionClock(session: Session, nowMs: number, snapshotAtMs: number): SessionClock {
    const passedSec = isSessionPaused(session) ? 0 : Math.max(0, Math.floor((nowMs - snapshotAtMs) / 1000));

    return {
        elapsedSec: session.elapsedSeconds + passedSec,
        remainingSec: session.plannedEndTime ? Math.max(0, session.remainingSeconds - passedSec) : null,
    };
}

//3725 -> "1:02:05"
export function formatClock(totalSec: number): string {
    const pad = (n: number) => String(n).padStart(2, "0");
    const hours = Math.floor(totalSec / 3600);
    const minutes = Math.floor((totalSec % 3600) / 60);
    return `${hours}:${pad(minutes)}:${pad(totalSec % 60)}`;
}

//The cost always comes from the server: the finished session has `totalCost`, the active one — `currentCost`
export const sessionCost = (session: Session): number => session.totalCost ?? session.currentCost;
