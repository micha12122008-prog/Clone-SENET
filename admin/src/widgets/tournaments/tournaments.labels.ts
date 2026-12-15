import type { BadgeTone } from "../../ui";
import {
    BRACKET_TYPES,
    TOURNAMENT_FORMATS,
    TOURNAMENT_GAMES,
    TOURNAMENT_STATUSES,
    type BracketType,
    type Tournament,
    type TournamentFormat,
    type TournamentGame,
    type TournamentStatus,
} from "../../services/tournaments/tournaments.types";
import { formatUah } from "../zones/zones.labels";
export { errorText, formatDateTime, formatUah } from "../zones/zones.labels";//Formatters and errorText are already in the zones — no need to duplicate
export { localInputToIso, nextHourLocalInput } from "../bookings/bookings.labels";//datetime-local <-> ISO helpers of the bookings

export { BRACKET_TYPES, TOURNAMENT_FORMATS, TOURNAMENT_GAMES, TOURNAMENT_STATUSES };

export const GAME_LABEL: Record<TournamentGame, string> = {
    CS2: "CS2",
    DOTA2: "Dota 2",
    VALORANT: "Valorant",
    FIFA: "FIFA",
};

//A game outside the four of the ТЗ (an old database) is shown as is
export const gameLabel = (code: string): string => GAME_LABEL[code as TournamentGame] ?? code;

//The format of the ТЗ is a field: 1×1 or 5×5
export const FORMAT_LABEL: Record<TournamentFormat, string> = {
    SOLO_1X1: "1×1",
    TEAM_5X5: "5×5",
};

export const BRACKET_LABEL: Record<BracketType, string> = {
    SINGLE_ELIMINATION: "Single Elimination",
    DOUBLE_ELIMINATION: "Double Elimination",
    ROUND_ROBIN: "Round Robin",
};

//Status of the ТЗ: реєстрація / LIVE / завершено
export const STATUS_LABEL: Record<TournamentStatus, string> = {
    REGISTRATION: "Реєстрація",
    LIVE: "LIVE",
    COMPLETED: "Завершено",
};

export const STATUS_TONE: Record<TournamentStatus, BadgeTone> = {
    REGISTRATION: "info",
    LIVE: "danger",
    COMPLETED: "neutral",
};

//"1×1 · Single Elimination"; a part the backend did not send is skipped
export function formatLabel(tournament: Tournament): string {
    const parts = [
        tournament.format ? FORMAT_LABEL[tournament.format] : null,
        tournament.bracketType ? BRACKET_LABEL[tournament.bracketType] : null,
    ].filter((part): part is string => part !== null);
    return parts.length > 0 ? parts.join(" · ") : "—";
}

//The entry fee 0 means a free application (nothing is charged from the balance)
export const entryFeeLabel = (tournament: Tournament): string => (tournament.entryFee > 0 ? formatUah(tournament.entryFee) : "Безкоштовно");

//The stream is a plain URL field; only http(s) links are accepted and rendered as links
export function isHttpUrl(value: string): boolean {
    try {
        const url = new URL(value);
        return url.protocol === "http:" || url.protocol === "https:";
    } catch {
        return false;
    }
}
