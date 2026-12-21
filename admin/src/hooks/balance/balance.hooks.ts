import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { BalanceService } from "../../services/balance/balance.service";
import type { AdminTopUpInput } from "../../services/balance/balance.types";
import { queryKeys } from "../queryKeys";

//The balance journal (balance_ledger): top-ups and charges (sessions and, from week 6, bar orders) in one history
//Week 7: with `userId` it is the journal of one client (the client card), otherwise the whole club journal
export function useBalanceJournal(userId?: string) {
    return useQuery({
        queryKey: queryKeys.balance.journal(userId),
        queryFn: () => BalanceService.listJournal(30, userId),
    });
}

//Week 7: cash top-up from the club desk. The balance changes, so the journal (the same balance_ledger) and the client
//card / search results (they show the balance) become outdated
export function useAdminTopUp() {
    const queryClient = useQueryClient();
    return useMutation({
        mutationFn: (input: AdminTopUpInput) => BalanceService.adminTopUp(input),
        onSuccess: () =>
            Promise.all([
                queryClient.invalidateQueries({ queryKey: queryKeys.balance.all }),
                queryClient.invalidateQueries({ queryKey: queryKeys.clients.all }),
            ]),
    });
}
