import { keepPreviousData, useQuery } from "@tanstack/react-query";
import { ClientsService } from "../../services/clients/clients.service";
import { queryKeys } from "../queryKeys";

const MIN_SEARCH_LENGTH = 2;

//Searching for a client for a booking from the floor. Fewer than 2 characters — request not sent (enabled: false)
//Week 7: the same search is used by the «Клієнти» screen (the backend searches the nick, the phone and the email in one `search`)
export function useClientSearch(search: string) {
    const term = search.trim();
    return useQuery({
        queryKey: queryKeys.clients.search(term),
        queryFn: () => ClientsService.search(term),
        enabled: term.length >= MIN_SEARCH_LENGTH,
        staleTime: 30_000,
        placeholderData: keepPreviousData,
    });
}

//Week 7: the opened client card. Not cached for long: the balance changes after a top-up, a session or an order
export function useClientProfile(id: string | null) {
    return useQuery({
        queryKey: queryKeys.clients.profile(id),
        queryFn: () => ClientsService.getById(id as string),
        enabled: id !== null,
    });
}
