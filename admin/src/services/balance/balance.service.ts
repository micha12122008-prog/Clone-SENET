import { adminTopUpUrl, balanceTransactionsUrl } from "../../config/api.config";
import { http } from "../api/http-client";
import { unwrap, type Envelope } from "../api/envelope";
import { isRaw, num, str } from "../api/raw";
import type { AdminTopUpInput, AdminTopUpResult, BalanceJournalPage } from "./balance.types";

export const BalanceService = {
    //The newest operations first (the backend sorts by createdAt desc); one page is enough for the admin screen.
    //Week 7: `userId` narrows the same journal to one client (the client card); the backend already supports it.
    async listJournal(limit = 30, userId?: string): Promise<BalanceJournalPage> {
        return unwrap(
            await http.get<Envelope<BalanceJournalPage>>(balanceTransactionsUrl(), {
                params: { page: 1, limit, userId: userId || undefined },
            }),
        );
    },

    //Week 7: cash top-up from the club desk (ADMIN). It writes the same balance_ledger as the training top-up of the client
    async adminTopUp(input: AdminTopUpInput): Promise<AdminTopUpResult> {
        const data = unwrap(await http.post<Envelope<unknown>>(adminTopUpUrl(), input));
        const raw = isRaw(data) ? data : {};

        return {
            addedAmount: num(raw.addedAmount ?? input.amount),
            balanceBefore: num(raw.balanceBefore),
            balanceAfter: num(raw.balanceAfter ?? raw.newBalance),
            message: str(raw.message),
        };
    },
};
