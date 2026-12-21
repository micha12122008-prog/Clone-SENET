import { asList, isRaw, num, str, type Raw } from "../api/raw";
import type {
    BracketType,
    Tournament,
    TournamentApplicant,
    TournamentDetails,
    TournamentFormat,
    TournamentMatch,
    TournamentStatus,
} from "./tournaments.types";

//The single adapter between the tournaments responses (TournamentsService.findAll / findOne, Prisma objects) and the admin models.

const upper = (value: unknown): string => (typeof value === "string" ? value.trim().toUpperCase() : "");

//The week 7 backend returns the game as «CS2» / «Dota 2» / «Valorant» / «FIFA» (it normalizes every accepted spelling),
//while the admin works with the codes of TOURNAMENT_GAMES, so the filter and the labels keep matching.
function normalizeGame(value: unknown): string {
    const key = upper(value).replace(/\s+/g, "");
    if (key === "CS2") return "CS2";
    if (key === "DOTA2") return "DOTA2";
    if (key === "VALORANT") return "VALORANT";
    if (key === "FIFA") return "FIFA";
    return str(value) ?? "—";//a game outside the four is shown as is
}

export function normalizeStatus(value: unknown): TournamentStatus {
    const key = upper(value);
    if (key === "LIVE") return "LIVE";
    if (key === "COMPLETED" || key === "ЗАВЕРШЕНО" || key === "FINISHED") return "COMPLETED";
    return "REGISTRATION";//REGISTRATION, the Swagger value REGISTRATION_OPEN and the unknown ones
}

//`format` is one text of the backend: «5×5 · Single Elimination». The sign × is the multiplication sign, not the letter x.
const formatKey = (value: unknown): string => upper(value).replace(/×/g, "X");

function normalizeFormat(value: unknown): TournamentFormat | null {
    const key = formatKey(value);
    if (key.includes("1X1") || key.includes("SOLO")) return "SOLO_1X1";
    if (key.includes("5X5") || key.includes("TEAM")) return "TEAM_5X5";
    return null;
}

function normalizeBracket(value: unknown): BracketType | null {
    const key = upper(value);
    if (key.includes("SINGLE")) return "SINGLE_ELIMINATION";
    if (key.includes("DOUBLE")) return "DOUBLE_ELIMINATION";
    if (key.includes("ROUND") || key.includes("ROBIN")) return "ROUND_ROBIN";
    return null;
}

export function mapTournament(raw: Raw): Tournament {
    const counts = isRaw(raw._count) ? raw._count : {};

    return {
        id: str(raw.id) ?? "",
        title: str(raw.title) ?? "—",
        game: normalizeGame(raw.game),
        format: normalizeFormat(raw.format),
        //the week 7 service joins the bracket type into the text `format` («5×5 · Single Elimination»), so it is parsed from there
        bracketType: normalizeBracket(raw.format),
        status: normalizeStatus(raw.status),
        prizePool: num(raw.prizePool),
        entryFee: num(raw.entryFee),
        maxSlots: num(raw.maxSlots),
        startTime: str(raw.startTime) ?? "",
        streamUrl: str(raw.streamUrl),
        applicationsCount: raw._count !== undefined ? num(counts.applications) : asList(raw.applications).length,
        matchesCount: raw._count !== undefined ? num(counts.matches) : asList(raw.matches).length,
    };
}

export function mapMatch(raw: Raw, index: number): TournamentMatch {
    return {
        id: str(raw.id) ?? `match-${index}`,
        orderIndex: raw.orderIndex !== undefined ? num(raw.orderIndex) : index,
        participant1: str(raw.participant1) ?? "—",
        participant2: str(raw.participant2) ?? "—",
        score1: num(raw.score1),
        score2: num(raw.score2),
        winnerName: str(raw.winnerName),
    };
}

function mapApplicant(raw: Raw, index: number): TournamentApplicant {
    const user = isRaw(raw.user) ? raw.user : null;
    const username = str(user?.username);
    const teamName = str(raw.teamName);
    const members = Array.isArray(raw.teamMembers) ? raw.teamMembers.filter((m): m is string => typeof m === "string") : [];

    return {
        id: str(raw.id) ?? `application-${index}`,
        label: teamName ?? username ?? "—",
        username,
        teamName,
        members,
    };
}

export function mapTournamentDetails(data: unknown): TournamentDetails {
    const raw = isRaw(data) ? data : {};

    return {
        ...mapTournament(raw),
        //the backend orders the matches by orderIndex; the sort only protects the "ordered list" if it ever stops doing so
        matches: asList(raw.matches)
            .map(mapMatch)
            .sort((a, b) => a.orderIndex - b.orderIndex),
        applicants: asList(raw.applications).map(mapApplicant),
    };
}
