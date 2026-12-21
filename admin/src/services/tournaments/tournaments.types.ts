//Week 7 (admin part: tournaments). Contract: backend/src/modules/tournaments (TournamentsController, tournaments.dto.ts).
//
//BLIND-W7: the backend in the archive is on week 6, where the tournaments module is only the week-1 skeleton:
//the endpoints exist, but there is no admin guard, no entry-fee charge, `bracketType` / `description` are not saved,
//and there is NO endpoint to add a match. The shapes below follow the current DTOs; every place where the week 7 backend
//may differ is marked with `BLIND-W7` (search the admin code for it) so it can be re-checked when the week 7 backend arrives.

//The four games of the ТЗ
export const TOURNAMENT_GAMES = ["CS2", "DOTA2", "VALORANT", "FIFA"] as const;
export type TournamentGame = (typeof TOURNAMENT_GAMES)[number];

//Format of the ТЗ is a FIELD (1×1 or 5×5), nothing is generated from it
export const TOURNAMENT_FORMATS = ["SOLO_1X1", "TEAM_5X5"] as const;
export type TournamentFormat = (typeof TOURNAMENT_FORMATS)[number];

//Bracket type is a field too: Single Elimination, Double Elimination or Round Robin
export const BRACKET_TYPES = ["SINGLE_ELIMINATION", "DOUBLE_ELIMINATION", "ROUND_ROBIN"] as const;
export type BracketType = (typeof BRACKET_TYPES)[number];

//Prisma enum TournamentStatus (the database stores «реєстрація» / «live» / «завершено», the API sends the enum keys)
export const TOURNAMENT_STATUSES = ["REGISTRATION", "LIVE", "COMPLETED"] as const;
export type TournamentStatus = (typeof TOURNAMENT_STATUSES)[number];

//The normalized tournament (see mapTournament)
export interface Tournament {
    id: string;
    title: string;
    game: string;//kept as string: a value outside the 4 games must still be displayed
    format: TournamentFormat | null;
    bracketType: BracketType | null;//null — the backend did not send it (the week-1 service does not save it)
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

//POST /tournaments (CreateTournamentDto). The backend uses forbidNonWhitelisted, so only the DTO fields are sent.
export interface CreateTournamentInput {
    title: string;
    game: TournamentGame;
    format: TournamentFormat;
    bracketType: BracketType;
    prizePool: number;
    entryFee: number;
    maxParticipants: number;//the number of slots
    startTime: string;//ISO 8601
    streamUrl?: string;
}

//BLIND-W7: POST /tournaments/:id/matches does not exist in the week 6 backend. The body is a guess:
//a row of the ordered list with two participants. `orderIndex` is the position in the list.
export interface CreateMatchInput {
    participant1: string;
    participant2: string;
    orderIndex: number;
}

//PATCH /tournaments/:id/matches/:matchId (UpdateMatchScoreDto). score1/score2 are required by the DTO,
//the winner is sent as `winnerId` (the week-1 service stores it into `winnerName`, i.e. it is the participant name).
export interface SetMatchWinnerInput {
    score1: number;
    score2: number;
    winner: string;//the name of participant1 or participant2
}
