import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { SessionsService } from "../../services/sessions/sessions.service";
import type {
    ExtendSessionInput,
    RelocateSessionInput,
    StopSessionInput,
} from "../../services/sessions/sessions.types";
import { queryKeys } from "../queryKeys";

//The cost and the status are calculated by the server, so the active sessions are re-requested by polling (the same API process, no WebSocket in admin).
//The seconds of the timer tick locally (useNow); the request only synchronizes the cost, the pause and the end.
const ACTIVE_POLL_MS = 10_000;

export function useActiveSessions() {
    return useQuery({
        queryKey: queryKeys.sessions.active(),
        queryFn: () => SessionsService.listActive(),
        refetchInterval: ACTIVE_POLL_MS,
    });
}

//The whole journal (active + finished): it is the only list that has `bookingId`
export function useSessionsJournal() {
    return useQuery({
        queryKey: queryKeys.sessions.journal(),
        queryFn: () => SessionsService.listJournal(),
    });
}

//Last finished sessions for reprinting the receipt
export function useFinishedSessions() {
    return useQuery({
        queryKey: queryKeys.sessions.journal(),
        queryFn: () => SessionsService.listJournal(),
        select: (items) =>
            items
                .filter((s) => s.status === "FINISHED")
                .sort((a, b) => (b.actualEndTime ?? b.startTime).localeCompare(a.actualEndTime ?? a.startTime)),
    });
}

//Week 7: the session history of one client (the client card).
//The backend GET /sessions has no `userId` filter yet (week 6), so the journal is filtered on the admin side by `userId`.
//BLIND-W7: if the week 7 backend adds `GET /sessions?userId=`, pass it to the service instead of filtering here (the same query key is reused on purpose).
export function useClientSessions(userId: string | null) {
    return useQuery({
        queryKey: queryKeys.sessions.journal(),
        queryFn: () => SessionsService.listJournal(),
        enabled: userId !== null,
        select: (items) =>
            items
                .filter((s) => s.userId === userId)
                .sort((a, b) => b.startTime.localeCompare(a.startTime)),
    });
}

//A session changes the place status (вільно/зайнято/бронь), the zone counters and the booking, so all of them become outdated
function useInvalidateSessionDependants() {
    const queryClient = useQueryClient();
    return () =>
        Promise.all([
            queryClient.invalidateQueries({ queryKey: queryKeys.sessions.all }),
            queryClient.invalidateQueries({ queryKey: queryKeys.places.all }),
            queryClient.invalidateQueries({ queryKey: queryKeys.zones.all }),
            queryClient.invalidateQueries({ queryKey: queryKeys.bookings.all }),
        ]);
}

//Start of the session from the booking (check-in on the backend)
export function useStartSessionFromBooking() {
    const invalidate = useInvalidateSessionDependants();
    return useMutation({
        mutationFn: (bookingId: string) => SessionsService.checkIn({ bookingId }),
        onSuccess: invalidate,
    });
}

export function usePauseSession() {
    const invalidate = useInvalidateSessionDependants();
    return useMutation({
        mutationFn: (id: string) => SessionsService.pause(id),
        onSuccess: invalidate,
    });
}

export function useResumeSession() {
    const invalidate = useInvalidateSessionDependants();
    return useMutation({
        mutationFn: (id: string) => SessionsService.resume(id),
        onSuccess: invalidate,
    });
}

export function useStopSession() {
    const invalidate = useInvalidateSessionDependants();
    return useMutation({
        mutationFn: ({ id, input }: { id: string; input: StopSessionInput }) => SessionsService.stop(id, input),
        //Not awaited: the stopped row disappears from the list, and the screen has to open the receipt right after the response
        onSuccess: () => {
            void invalidate();
        },
    });
}

export function useExtendSession() {
    const invalidate = useInvalidateSessionDependants();
    return useMutation({
        mutationFn: ({ id, input }: { id: string; input: ExtendSessionInput }) => SessionsService.extend(id, input),
        onSuccess: invalidate,
    });
}

export function useRelocateSession() {
    const invalidate = useInvalidateSessionDependants();
    return useMutation({
        mutationFn: ({ id, input }: { id: string; input: RelocateSessionInput }) =>
            SessionsService.relocate(id, input),
        onSuccess: invalidate,
    });
}

//The receipt of a finished session does not change, so it is cached for a few minutes
export function useSessionReceipt(sessionId: string | null) {
    return useQuery({
        queryKey: queryKeys.sessions.receipt(sessionId),
        queryFn: () => SessionsService.getReceipt(sessionId as string),
        enabled: sessionId !== null,
        staleTime: 5 * 60_000,
    });
}
