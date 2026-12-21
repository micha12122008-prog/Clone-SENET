//Week 5 backend, used in week 6 to show the order charge from the balance.
//Corresponds to GET /payments/transactions (PaymentsController.getTransactions, ADMIN only).

//The backend derives `type`: TOP_UP (amount >= 0), STORE_PURCHASE (a bar order charge, week 6), otherwise SESSION_CHARGE / BOOKING_PREPAY.
export interface BalanceEntry {
    id: string;
    userId: string;
    username: string | null;
    type: string;
    amount: number;//positive — top-up, negative — charge
    balanceBefore: number;
    balanceAfter: number;
    description: string;
    isCashAdmin: boolean;//true — cash top-up through the club desk
    createdAt: string;
}

export interface BalanceJournalPage {
    items: BalanceEntry[];
    total: number;
    page: number;
    limit: number;
}

//Week 7: POST /payments/admin-top-up (AdminTopUpDto, ADMIN only). Cash goes to the same balance_ledger as the client's training top-up.
export interface AdminTopUpInput {
    userId: string;
    amount: number;//UAH, the backend minimum is 1
    method: "CASH" | "CARD";//the admin desk sends CASH (CARD is only a mark, there is no acquiring)
    description?: string;
}

export interface AdminTopUpResult {
    addedAmount: number;
    balanceBefore: number;
    balanceAfter: number;
    message: string | null;
}
