import {
    activeSessionsUrl,
    sessionExtendUrl,
    sessionPauseUrl,
    sessionReceiptUrl,
    sessionRelocateUrl,
    sessionResumeUrl,
    sessionsUrl,
    sessionStartUrl,
    sessionStopUrl,
} from "../../config/api.config";
import { http } from "../api/http-client";
import { unwrap, type Envelope } from "../api/envelope";
import type {
    ExtendSessionInput,
    PaymentMethod,
    RelocateSessionInput,
    Session,
    SessionReceipt,
    StartSessionInput,
    StopSessionInput,
} from "./sessions.types";

//[BLIND-W5] The only place where the payment method is converted to/from the backend format (see PaymentMethod in sessions.types.ts)
const toApiMethod = (method: PaymentMethod): string => method;
const fromApiMethod = (raw: string): PaymentMethod => raw as PaymentMethod;

//Mutations do not use the response body: after each of them the hooks reload the lists, so the screen always shows the server state.
export const SessionsService = {
    async listActive(): Promise<Session[]> {
        return unwrap(await http.get<Envelope<Session[]>>(activeSessionsUrl()));
    },

    //[BLIND-W5] The journal stub returns active and finished sessions together and without pagination; the real one may differ
    async listJournal(): Promise<Session[]> {
        return unwrap(await http.get<Envelope<Session[]>>(sessionsUrl()));
    },

    async start(input: StartSessionInput): Promise<void> {
        await http.post(sessionStartUrl(), input);
    },

    //[BLIND-W5] Pause freezes the remaining time and the accrual (backend responsibility, week 5)
    async pause(id: string): Promise<void> {
        await http.post(sessionPauseUrl(id));
    },

    async resume(id: string): Promise<void> {
        await http.post(sessionResumeUrl(id));
    },

    async stop(id: string, input: StopSessionInput): Promise<void> {
        await http.post(sessionStopUrl(id), { paymentMethod: toApiMethod(input.paymentMethod) });
    },

    async extend(id: string, input: ExtendSessionInput): Promise<void> {
        await http.post(sessionExtendUrl(id), input);
    },

    async relocate(id: string, input: RelocateSessionInput): Promise<void> {
        await http.post(sessionRelocateUrl(id), input);
    },

    async getReceipt(id: string): Promise<SessionReceipt> {
        const receipt = unwrap(await http.get<Envelope<SessionReceipt>>(sessionReceiptUrl(id)));
        return { ...receipt, paymentMethod: fromApiMethod(receipt.paymentMethod) };
    },
};
