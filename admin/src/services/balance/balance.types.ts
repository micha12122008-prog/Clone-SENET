//Week 5 backend, used in week 6 to show the order charge from the balance.
//Corresponds to GET /payments/transactions (PaymentsController.getTransactions, ADMIN only).

//The backend derives `type` from the sign of the amount: >= 0 is TOP_UP, otherwise SESSION_CHARGE.
//The admin does not rely on it (an order charge is a negative amount too) and labels the row by the sign and `description`.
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
