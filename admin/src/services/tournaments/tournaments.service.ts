import { tournamentMatchUrl, tournamentMatchesUrl, tournamentUrl, tournamentsUrl } from "../../config/api.config";
import { http } from "../api/http-client";
import { unwrap, type Envelope } from "../api/envelope";
import { asList } from "../api/raw";
import { mapTournament, mapTournamentDetails } from "./tournaments.mappers";
import { BRACKET_API_VALUE, FORMAT_API_VALUE } from "./tournaments.types";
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
    //All the tournaments. The game / status filters are applied on the admin side: the list is small (a club, not a platform),
    //and the backend accepts several spellings of the same game / status, so the admin filters by its own normalized values.
    async list(): Promise<Tournament[]> {
        return asList(unwrap(await http.get<Envelope<unknown>>(tournamentsUrl()))).map(mapTournament);
    },

    //The tournament with its ordered matches and applications
    async get(id: string): Promise<TournamentDetails> {
        return mapTournamentDetails(unwrap(await http.get<Envelope<unknown>>(tournamentUrl(id))));
    },

    async create(input: CreateTournamentInput): Promise<void> {
        await http.post(tournamentsUrl(), {
            title: input.title,
            game: input.game,
            format: FORMAT_API_VALUE[input.format],
            bracketType: BRACKET_API_VALUE[input.bracketType],
            prizePool: input.prizePool,
            entryFee: input.entryFee,
            maxSlots: input.maxSlots,
            startTime: input.startTime,
            streamUrl: input.streamUrl,
        });
    },

    //The admin adds a row of the ordered match list (POST /tournaments/:id/matches); the winner is empty until the admin writes it
    async createMatch(tournamentId: string, input: CreateMatchInput): Promise<void> {
        await http.post(tournamentMatchesUrl(tournamentId), input);
    },

    //The winner is written by the admin (ТЗ: there is no bracket generator and no automatic winner).
    //The week 7 backend stores the participant name in `winnerName`.
    async setMatchWinner(tournamentId: string, matchId: string, input: SetMatchWinnerInput): Promise<void> {
        await http.patch(tournamentMatchUrl(tournamentId, matchId), {
            score1: input.score1,
            score2: input.score2,
            winnerName: input.winner,
        });
    },
};
