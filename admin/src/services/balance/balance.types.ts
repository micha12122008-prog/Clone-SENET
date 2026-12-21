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
