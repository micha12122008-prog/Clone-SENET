import { useQuery } from "@tanstack/react-query";
import { BalanceService } from "../../services/balance/balance.service";
import { queryKeys } from "../queryKeys";

//The balance journal (balance_ledger): top-ups and charges (sessions and, from week 6, bar orders) in one history
export function useBalanceJournal() {
    return useQuery({
        queryKey: queryKeys.balance.journal(),
        queryFn: () => BalanceService.listJournal(),
    });
}
