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

export const sessionClientLabel = (session: Session): string =>
    session.clientName || session.username || GUEST_LABEL;

//[BLIND-W5] The stub reports the pause only through `status`; the week 5 backend is expected to send `isPaused` as well
export const isSessionPaused = (session: Session): boolean => session.status === "PAUSED" || session.isPaused === true;

//A balance payment is possible only for a session with a registered client
export const hasClient = (session: Session): boolean => Boolean(session.userId || session.username);

export interface SessionClock {
    elapsedSec: number;
    remainingSec: number | null;//null — the planned end is unknown
}

//The only place that calculates the timer. `nowMs` comes from useNow, so the function itself is pure.
//Paused session: the clock stands at the moment of the pause (pausedAt), it does not depend on `nowMs`.
//[BLIND-W5] Assumptions about the week 5 backend: `pausedDurationSec` is the sum of the finished pauses, `pausedAt` is the start of the current one,
//`plannedEndTime` is NOT moved by the pause (remaining = planned length − played time). If the backend moves plannedEndTime, change only `remainingSec` below.
export function sessionClock(session: Session, nowMs: number): SessionClock {
    const startMs = new Date(session.startTime).getTime();
    const pausedBeforeSec = session.pausedDurationSec ?? 0;

    let elapsedSec: number;
    if (!isSessionPaused(session)) {
        elapsedSec = (nowMs - startMs) / 1000 - pausedBeforeSec;
    } else if (session.pausedAt) {
        elapsedSec = (new Date(session.pausedAt).getTime() - startMs) / 1000 - pausedBeforeSec;
    } else {
        elapsedSec = session.durationMinutes * 60;//no pause moment — we trust the server snapshot
    }
    elapsedSec = Math.max(0, Math.floor(elapsedSec));

    const remainingSec = session.plannedEndTime
        ? Math.max(0, Math.floor((new Date(session.plannedEndTime).getTime() - startMs) / 1000 - elapsedSec))
        : null;

    return { elapsedSec, remainingSec };
}

//3725 -> "1:02:05"
export function formatClock(totalSec: number): string {
    const pad = (n: number) => String(n).padStart(2, "0");
    const hours = Math.floor(totalSec / 3600);
    const minutes = Math.floor((totalSec % 3600) / 60);
    return `${hours}:${pad(minutes)}:${pad(totalSec % 60)}`;
}

//The cost always comes from the server: the active session has `currentCost`, the finished one — `totalCost`
export const sessionCost = (session: Session): number | undefined => session.currentCost ?? session.totalCost;
