import type { ClientProfile } from "../../services/clients/clients.types";
import type { Session } from "../../services/sessions/sessions.types";
export { errorText, formatDateTime, formatUah } from "../zones/zones.labels";//Formatters and errorText are already in the zones — no need to duplicate
export { SESSION_STATUS_LABEL, SESSION_STATUS_TONE } from "../sessions/sessions.labels";

//The quick amounts of the cash desk (UAH); any other amount can be typed
export const TOP_UP_PRESETS = [100, 200, 500, 1000] as const;

//The backend minimum of the admin top-up (AdminTopUpDto.amount)
export const MIN_TOP_UP_AMOUNT = 1;

//«Нік або телефон» is one field. A phone typed with spaces, dashes or brackets is cleaned up (the backend does a substring match
//against the stored «+380...»); a nick is left as is.
export function normalizeSearchTerm(raw: string): string {
    const term = raw.trim();
    return /^[\d\s()+-]+$/.test(term) ? term.replace(/[\s()-]/g, "") : term;
}

export const clientFullName = (client: ClientProfile): string =>
    [client.firstName, client.lastName].filter(Boolean).join(" ") || "—";

//«2 год 05 хв»
export function formatMinutes(totalMinutes: number): string {
    const minutes = Math.max(0, Math.round(totalMinutes));
    const hours = Math.floor(minutes / 60);
    const rest = String(minutes % 60).padStart(2, "0");
    return hours > 0 ? `${hours} год ${rest} хв` : `${minutes} хв`;
}

//A finished session has its final `totalCost`; a running one has the live `currentCost`
export const sessionCost = (session: Session): number => session.totalCost ?? session.currentCost;

//Played time without pauses: the server sends minutes for a running session and for a finished one
export const sessionMinutes = (session: Session): number =>
    session.activeDurationMinutes > 0 ? session.activeDurationMinutes : Math.round(session.elapsedSeconds / 60);
