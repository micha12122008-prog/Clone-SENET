import { asList, isRaw, num, str, type Raw } from "../api/raw";
import type { ClientProfile, ClientsPage } from "./clients.types";

//Adapter between GET /users, GET /users/:id (UsersService.sanitize) and the admin models.
//Prisma Decimal (balance) is serialized as a string, so it is converted to a number here.
export function mapClient(raw: Raw): ClientProfile {
    return {
        id: str(raw.id) ?? "",
        username: str(raw.username) ?? "—",
        phone: str(raw.phone) ?? "",
        email: str(raw.email) ?? "",
        firstName: str(raw.firstName),
        lastName: str(raw.lastName),
        balance: num(raw.balance),
        totalPlayTimeMinutes: num(raw.totalPlayTimeMinutes),
        createdAt: str(raw.createdAt) ?? "",
    };
}

export function mapClientsPage(data: unknown): ClientsPage {
    const raw = isRaw(data) ? data : {};
    const items = asList(data).map(mapClient);

    return {
        items,
        total: raw.total !== undefined ? num(raw.total) : items.length,
        page: raw.page !== undefined ? num(raw.page) : 1,
        limit: raw.limit !== undefined ? num(raw.limit) : items.length,
    };
}
