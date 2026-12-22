import type { BookingsFilter, CheckInLookup } from "../services/bookings/bookings.types";
import type { PlacesFilter } from "../services/places/places.types";

//The only place where cache keys are constructed—this ensures that invalidation stays in sync with requests
export const queryKeys = {
    zones: {
        all: ["zones"] as const,
        list: () => ["zones", "list"] as const,
    },
    places: {
        all: ["places"] as const,
        list: (filter: PlacesFilter) => ["places", "list", filter] as const,
    },
    repairs: {
        all: ["repairs"] as const,
        byPlace: (placeId: string) => ["repairs", placeId] as const,
    },
    tariffs: {
        all: ["tariffs"] as const,
        list: () => ["tariffs", "list"] as const,
    },
    bookings: {
        all: ["bookings"] as const,
        list: (filter: BookingsFilter) => ["bookings", "list", filter] as const,
        checkIn: (lookup: CheckInLookup | null) => ["bookings", "check-in", lookup] as const,
    },
    sessions: {
        all: ["sessions"] as const,
        active: () => ["sessions", "active"] as const,
        journal: () => ["sessions", "journal"] as const,
        //week 7: the history of one client (the client card); it stays under `all`, so every session mutation reloads it
        byUser: (userId: string | null) => ["sessions", "by-user", userId] as const,
        receipt: (sessionId: string | null) => ["sessions", "receipt", sessionId] as const,
    },
    clients: {
        all: ["clients"] as const,
        search: (search: string) => ["clients", "search", search] as const,
        profile: (id: string | null) => ["clients", "profile", id] as const,
    },
    menu: {
        all: ["menu"] as const,
        list: () => ["menu", "list"] as const,
    },
    orders: {
        all: ["orders"] as const,
        list: () => ["orders", "list"] as const,
    },
    balance: {
        all: ["balance"] as const,
        //week 7: the same journal filtered by a client (the client card); without userId — the whole club journal
        journal: (userId?: string) => (userId ? (["balance", "journal", userId] as const) : (["balance", "journal"] as const)),
    },
    //week 8: the aggregates of the analytics screen (the dashboard has its own key: ["dashboard", "snapshot"])
    analytics: {
        all: ["analytics"] as const,
        revenue: (period: string) => ["analytics", "revenue", period] as const,
        utilization: () => ["analytics", "utilization"] as const,
        barSales: () => ["analytics", "bar-sales"] as const,
        schedule: (date: string) => ["analytics", "schedule", date] as const,
    },
    tournaments: {
        all: ["tournaments"] as const,
        list: () => ["tournaments", "list"] as const,
        detail: (id: string | null) => ["tournaments", "detail", id] as const,
    },
};
