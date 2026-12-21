import { balanceTransactionsUrl } from "../../config/api.config";
import { http } from "../api/http-client";
import { unwrap, type Envelope } from "../api/envelope";
import type { BalanceJournalPage } from "./balance.types";

export const BalanceService = {
    //The newest operations first (the backend sorts by createdAt desc); one page is enough for the admin screen
    async listJournal(limit = 30): Promise<BalanceJournalPage> {
        return unwrap(
            await http.get<Envelope<BalanceJournalPage>>(balanceTransactionsUrl(), { params: { page: 1, limit } }),
        );
    },
};
