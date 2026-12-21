import { tournamentMatchUrl, tournamentMatchesUrl, tournamentUrl, tournamentsUrl } from "../../config/api.config";
import { http } from "../api/http-client";
import { unwrap, type Envelope } from "../api/envelope";
import { asList } from "../api/raw";
import { mapTournament, mapTournamentDetails } from "./tournaments.mappers";
import type {
    CreateMatchInput,
    CreateTournamentInput,
    SetMatchWinnerInput,
    Tournament,
    TournamentDetails,
} from "./tournaments.types";

//Week 7: tournaments (backend: TournamentsController). Mutations that do not need the response body return void:
//after each of them the hooks reload the lists, so the screen always shows the server state.
export const TournamentsService = {
    //All the tournaments. The game / status filters are applied on the admin side:
    //the Swagger status values of the week-1 controller (REGISTRATION_OPEN) differ from the Prisma enum (REGISTRATION),
    //so a server-side `?status=` filter is not reliable. The list is small (a club, not a platform).
    async list(): Promise<Tournament[]> {
        return asList(unwrap(await http.get<Envelope<unknown>>(tournamentsUrl()))).map(mapTournament);
    },

    //The tournament with its ordered matches and applications
    async get(id: string): Promise<TournamentDetails> {
        return mapTournamentDetails(unwrap(await http.get<Envelope<unknown>>(tournamentUrl(id))));
    },

    async create(input: CreateTournamentInput): Promise<void> {
        await http.post(tournamentsUrl(), input);
    },

    //BLIND-W7: POST /tournaments/:id/matches is NOT in the week 6 backend (there is no way to add a match, only to update one).
    //The admin adds a row of the ordered match list here; adapt the URL / body when the week 7 backend arrives.
    async createMatch(tournamentId: string, input: CreateMatchInput): Promise<void> {
        await http.post(tournamentMatchesUrl(tournamentId), input);
    },

    //The winner is written by the admin (ТЗ: there is no bracket generator and no automatic winner).
    //BLIND-W7: the week-1 DTO calls the winner field `winnerId` but the service stores it into `winnerName`;
    //the participant name is sent. Re-check the field name and value (name or id) against the week 7 backend.
    async setMatchWinner(tournamentId: string, matchId: string, input: SetMatchWinnerInput): Promise<void> {
        await http.patch(tournamentMatchUrl(tournamentId, matchId), {
            score1: input.score1,
            score2: input.score2,
            winnerId: input.winner,
        });
    },
};
