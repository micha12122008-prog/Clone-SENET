//Week 5
//Corresponds to SessionsController on the backend (module sessions), which is still a mock stub at the week 4 status.

export type SessionStatus = "ACTIVE" | "PAUSED" | "FINISHED";

//Payment method of the session. Enum PaymentMethod from schema.prisma: cash, card (only a mark, no acquiring), balance.
//[BLIND-W5] The backend may send/accept Ukrainian values ("готівка" | "картка" | "баланс") like it does for the place status.
//If so — only the mapping in sessions.service.ts (toApiMethod / fromApiMethod) must change, the screens stay as they are.
export type PaymentMethod = "CASH" | "CARD" | "BALANCE";

//The shape of GET /sessions/active and GET /sessions (journal).
//Fields without a note exist in the current backend stub.
//[BLIND-W5] Fields marked "blind" are expected from the week 5 backend (they exist in the Session table, but the stub does not return them).
export interface Session {
    id: string;
    computerId?: string;//place id (journal stub has no such field)
    computerName: string;
    computerNumber?: number;
    zoneId?: string;//blind
    zoneName?: string;//blind
    userId?: string | null;//blind
    username?: string | null;
    clientName?: string | null;//blind
    tariffName?: string;
    bookingId?: string | null;//blind: used to hide bookings with an already started session
    status: SessionStatus;//blind: "PAUSED"
    startTime: string;
    plannedEndTime?: string | null;//blind
    actualEndTime?: string;
    isPaused?: boolean;//blind
    pausedAt?: string | null;//blind
    pausedDurationSec?: number;//blind: total paused seconds before the current pause
    durationMinutes: number;
    remainingMinutes?: number;
    currentCost?: number;//the server is the only source of the cost: it must not grow while the session is paused
    totalCost?: number;
}

//POST /sessions/start. Start of the session from the booking.
//[BLIND-W5] The stub StartSessionDto has computerId, tariffId, userId, but NO bookingId, and the global ValidationPipe uses
//forbidNonWhitelisted — until the week 5 backend arrives this request is rejected with 400 because of `bookingId`.
export interface StartSessionInput {
    bookingId: string;
    computerId: string;
    tariffId: string;
    userId: string;
}

//POST /sessions/:id/stop
//[BLIND-W5] The stub has no body for stop. The payment method is a week 5 backend field.
export interface StopSessionInput {
    paymentMethod: PaymentMethod;
}

//POST /sessions/:id/extend (ExtendSessionDto)
export interface ExtendSessionInput {
    additionalMinutes: number;
}

//POST /sessions/:id/relocate (ChangePcDto)
export interface RelocateSessionInput {
    newComputerId: string;
}

export interface ReceiptLine {
    title: string;
    quantity: number;
    amount: number;
}

//GET /sessions/:id/receipt
//[BLIND-W5] The whole endpoint and its shape are a guess. Only `lines` is optional: without it the screen builds one line from tariff + duration.
export interface SessionReceipt {
    sessionId: string;
    receiptNumber?: string;
    clubName?: string;
    issuedAt?: string;
    clientName?: string | null;
    computerName: string;
    zoneName?: string;
    tariffName?: string;
    startTime: string;
    endTime: string;
    durationMinutes: number;
    pausedMinutes?: number;
    lines?: ReceiptLine[];
    totalCost: number;
    paymentMethod: PaymentMethod;
}
