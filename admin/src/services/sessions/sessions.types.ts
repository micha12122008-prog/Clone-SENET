//Week 5
//Corresponds to SessionsController and PaymentsController (receipt) of the backend.

export type SessionStatus = "ACTIVE" | "PAUSED" | "FINISHED";

//Payment method of the session: the backend sends and accepts the enum keys (CARD is only a mark, there is no acquiring)
export type PaymentMethod = "CASH" | "CARD" | "BALANCE";

//The shape of GET /sessions/active and GET /sessions (journal).
//The metrics (elapsedSeconds, remainingSeconds, currentCost) are calculated by the server and are frozen while the session is paused.
export interface Session {
    id: string;
    userId: string | null;//null — guest session
    username: string;//the backend puts "Гість" here for a guest
    computerId: string;//place id
    computerNumber: number;
    computerName: string;
    zoneId?: string;//only in /sessions/active
    zoneName: string;
    tariffId: string;
    tariffName: string;
    bookingId?: string | null;//only in the journal /sessions
    status: SessionStatus;
    isActive: boolean;
    isPaused: boolean;
    startTime: string;
    plannedEndTime: string | null;//the backend moves it forward when the session is resumed
    actualEndTime?: string | null;//only in the journal
    totalCost?: number;//only in the journal
    elapsedSeconds: number;//played time without pauses
    remainingSeconds: number;
    remainingMinutes: number;
    activeDurationMinutes: number;
    pausedDurationSec: number;
    currentCost: number;
}

//POST /sessions/check-in: the session starts from the booking, the place becomes busy
export interface CheckInSessionInput {
    bookingId: string;
}

//POST /sessions/:id/stop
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

//GET /payments/receipt/:sessionId (only for a finished session, otherwise 400)
export interface SessionReceipt {
    receiptNumber: string;
    clubName: string;
    clubAddress: string;
    sessionId: string;
    stationName: string;
    zoneName: string;
    tariffName: string;
    clientUsername: string;
    startTime: string;
    actualEndTime: string;
    activeDurationMinutes: number;
    pausedDurationMinutes: number;
    paymentMethod: PaymentMethod;
    paymentMethodLabel: string;
    prepaidAmount: number;//prepayment of the booking
    totalCost: number;
    amountCharged: number;//totalCost minus prepaidAmount
    issuedAt: string;
}
