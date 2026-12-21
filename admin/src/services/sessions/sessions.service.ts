import {
    activeSessionsUrl,
    clientSessionsUrl,
    receiptUrl,
    sessionCheckInUrl,
    sessionExtendUrl,
    sessionPauseUrl,
    sessionRelocateUrl,
    sessionResumeUrl,
    sessionsUrl,
    sessionStopUrl,
} from "../../config/api.config";
import { http } from "../api/http-client";
import { unwrap, type Envelope } from "../api/envelope";
import type {
    CheckInSessionInput,
    ExtendSessionInput,
    RelocateSessionInput,
    Session,
    SessionReceipt,
    StopSessionInput,
} from "./sessions.types";

//Mutations do not use the response body: after each of them the hooks reload the lists, so the screen always shows the server state.
export const SessionsService = {
    async listActive(): Promise<Session[]> {
        return unwrap(await http.get<Envelope<Session[]>>(activeSessionsUrl()));
    },

    //Active and finished sessions together, without pagination
    async listJournal(): Promise<Session[]> {
        return unwrap(await http.get<Envelope<Session[]>>(sessionsUrl()));
    },

    //Week 7: the session history of one client for the client card (GET /users/:id/sessions, ADMIN)
    async listByUser(userId: string): Promise<Session[]> {
        return unwrap(await http.get<Envelope<Session[]>>(clientSessionsUrl(userId)));
    },

    async checkIn(input: CheckInSessionInput): Promise<void> {
        await http.post(sessionCheckInUrl(), input);
    },

    async pause(id: string): Promise<void> {
        await http.post(sessionPauseUrl(id));
    },

    async resume(id: string): Promise<void> {
        await http.post(sessionResumeUrl(id));
    },

    async stop(id: string, input: StopSessionInput): Promise<void> {
        await http.post(sessionStopUrl(id), input);
    },

    async extend(id: string, input: ExtendSessionInput): Promise<void> {
        await http.post(sessionExtendUrl(id), input);
    },

    async relocate(id: string, input: RelocateSessionInput): Promise<void> {
        await http.post(sessionRelocateUrl(id), input);
    },

    async getReceipt(id: string): Promise<SessionReceipt> {
        return unwrap(await http.get<Envelope<SessionReceipt>>(receiptUrl(id)));
    },
};
