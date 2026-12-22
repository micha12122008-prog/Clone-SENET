//Week 7 (admin part: tournaments). Contract: backend/src/modules/tournaments (TournamentsController, tournaments.dto.ts).
//
//Adapted to the week 7 backend (the blind spots of the previous week are resolved): POST /tournaments/:id/matches exists,
//the winner is `winnerName` (the name of a participant), `format` is a text field that keeps «1×1 · Single Elimination» in one value,
//the game comes back as «CS2» / «Dota 2» / «Valorant» / «FIFA».

//The four games of the ТЗ
export const TOURNAMENT_GAMES = ["CS2", "DOTA2", "VALORANT", "FIFA"] as const;
export type TournamentGame = (typeof TOURNAMENT_GAMES)[number];

//Format of the ТЗ is a FIELD (1×1 or 5×5), nothing is generated from it
export const TOURNAMENT_FORMATS = ["SOLO_1X1", "TEAM_5X5"] as const;
export type TournamentFormat = (typeof TOURNAMENT_FORMATS)[number];

//Bracket type is a field too: Single Elimination, Double Elimination or Round Robin
export const BRACKET_TYPES = ["SINGLE_ELIMINATION", "DOUBLE_ELIMINATION", "ROUND_ROBIN"] as const;
export type BracketType = (typeof BRACKET_TYPES)[number];

//What the backend stores: `format` is one text column. POST sends the format («1×1» / «5×5») and `bracketType` («Single Elimination» ...);
//the week 7 service joins them into «5×5 · Single Elimination». The mapper parses the same text back into the two admin fields.
export const FORMAT_API_VALUE: Record<TournamentFormat, string> = {
    SOLO_1X1: "1×1",
    TEAM_5X5: "5×5",
};
export const BRACKET_API_VALUE: Record<BracketType, string> = {
    SINGLE_ELIMINATION: "Single Elimination",
    DOUBLE_ELIMINATION: "Double Elimination",
    ROUND_ROBIN: "Round Robin",
};

//Prisma enum TournamentStatus (the database stores «реєстрація» / «live» / «завершено», the API sends the enum keys)
export const TOURNAMENT_STATUSES = ["REGISTRATION", "LIVE", "COMPLETED"] as const;
export type TournamentStatus = (typeof TOURNAMENT_STATUSES)[number];

//The normalized tournament (see mapTournament)
export interface Tournament {
    id: string;
    title: string;
    game: string;//kept as string: a value outside the 4 games must still be displayed
    format: TournamentFormat | null;
    bracketType: BracketType | null;//parsed from the text `format` of the backend; null — the text has no known bracket type
    status: TournamentStatus;
    prizePool: number;
    entryFee: number;//0 — free registration
    maxSlots: number;
    startTime: string;
    streamUrl: string | null;
    applicationsCount: number;
    matchesCount: number;
}

//A row of the ordered match list. The winner is written by the admin only: until then `winnerName` is null.
export interface TournamentMatch {
    id: string;
    orderIndex: number;
    participant1: string;
    participant2: string;
    score1: number;
    score2: number;
    winnerName: string | null;
}

//One application (solo — a nick, team — a team name with the nicks)
export interface TournamentApplicant {
    id: string;
    label: string;
    username: string | null;
    teamName: string | null;
    members: string[];
}

//GET /tournaments/:id: the tournament + its ordered matches + the applications
export interface TournamentDetails extends Tournament {
    matches: TournamentMatch[];
    applicants: TournamentApplicant[];
}

//POST /tournaments (CreateTournamentDto). The backend uses forbidNonWhitelisted, so only the DTO fields are sent
//(the service turns `format` / `bracketType` into the text the backend stores, see FORMAT_API_VALUE / BRACKET_API_VALUE).
export interface CreateTournamentInput {
    title: string;
    game: TournamentGame;
    format: TournamentFormat;
    bracketType: BracketType;
    prizePool: number;
    entryFee: number;
    maxSlots: number;//the number of slots (CreateTournamentDto.maxSlots)
    startTime: string;//ISO 8601
    streamUrl?: string;
}

//POST /tournaments/:id/matches (CreateMatchDto, ADMIN): a row of the ordered list with two participants.
//`orderIndex` is the position in the list; the winner stays empty until the admin writes it.
export interface CreateMatchInput {
    participant1: string;
    participant2: string;
    orderIndex: number;
}

//PATCH /tournaments/:id/matches/:matchId (UpdateMatchScoreDto, ADMIN). The winner is sent as `winnerName`,
//the name of participant1 or participant2 (`winnerId` is only a backend alias of the same field).
export interface SetMatchWinnerInput {
    score1: number;
    score2: number;
    winner: string;//the name of participant1 or participant2
}
