import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { TournamentsService } from "../../services/tournaments/tournaments.service";
import type {
    CreateMatchInput,
    CreateTournamentInput,
    SetMatchWinnerInput,
} from "../../services/tournaments/tournaments.types";
import { queryKeys } from "../queryKeys";

//Week 7: tournaments. Between the service and the screens there is always a TanStack Query hook (refetch, cache, isFetching, data)
export function useTournaments() {
    return useQuery({
        queryKey: queryKeys.tournaments.list(),
        queryFn: () => TournamentsService.list(),
    });
}

//The tournament with its matches and applications; the request is sent only when a tournament is opened
export function useTournament(id: string | null) {
    return useQuery({
        queryKey: queryKeys.tournaments.detail(id),
        queryFn: () => TournamentsService.get(id as string),
        enabled: id !== null,
    });
}

//Any change of a tournament or of its matches makes the list (counters) and the opened tournament outdated
function useInvalidateTournaments() {
    const queryClient = useQueryClient();
    return () => queryClient.invalidateQueries({ queryKey: queryKeys.tournaments.all });
}

export function useCreateTournament() {
    const invalidate = useInvalidateTournaments();
    return useMutation({
        mutationFn: (input: CreateTournamentInput) => TournamentsService.create(input),
        onSuccess: invalidate,
    });
}

export function useCreateMatch() {
    const invalidate = useInvalidateTournaments();
    return useMutation({
        mutationFn: ({ tournamentId, input }: { tournamentId: string; input: CreateMatchInput }) =>
            TournamentsService.createMatch(tournamentId, input),
        onSuccess: invalidate,
    });
}

export function useSetMatchWinner() {
    const invalidate = useInvalidateTournaments();
    return useMutation({
        mutationFn: ({ tournamentId, matchId, input }: { tournamentId: string; matchId: string; input: SetMatchWinnerInput }) =>
            TournamentsService.setMatchWinner(tournamentId, matchId, input),
        onSuccess: invalidate,
    });
}
