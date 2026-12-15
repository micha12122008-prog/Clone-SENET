import { clientUrl, usersUrl } from "../../config/api.config";
import { http } from "../api/http-client";
import { unwrap, type Envelope } from "../api/envelope";
import { isRaw } from "../api/raw";
import { mapClient, mapClientsPage } from "./clients.mappers";
import type { ClientProfile, ClientsPage } from "./clients.types";

export const ClientsService = {
    //Search by username, email, or phone number (GET /users?search=..., ADMIN only). Players only — role=CLIENT
    async search(search: string, limit = 10): Promise<ClientsPage> {
        return mapClientsPage(
            unwrap(
                await http.get<Envelope<unknown>>(usersUrl(), {
                    params: { search: search || undefined, role: "CLIENT", limit },
                }),
            ),
        );
    },

    //Week 7: the client card (GET /users/:id). Reloaded after a cash top-up to show the new balance
    async getById(id: string): Promise<ClientProfile> {
        const data = unwrap(await http.get<Envelope<unknown>>(clientUrl(id)));
        return mapClient(isRaw(data) ? data : {});
    },
};
