import { asList, isRaw, num, str, type Raw } from "../api/raw";
import { HOURS_OF_DAY } from "./analytics.types";
import type {
    BarSaleItem,
    BarSalesReport,
    HourLoad,
    RevenuePeriod,
    RevenuePoint,
    RevenueReport,
    ScheduleDevice,
    ScheduleDeviceHour,
    ScheduleReport,
    ScheduleState,
    ScheduleZone,
    ScheduleZoneHour,
    UtilizationReport,
    ZoneLoad,
} from "./analytics.types";

//The single adapter between the AnalyticsController responses and the admin models.
//BLIND-W8: the week 7 backend returns only the week-1 stubs, so every field name below except the top-level fields of the stubs
//(`totalRevenue`, `chartData`, `averageUtilizationPercent`, `peakHours`, `topProducts`) is a guess. Each value is read from the
//first of several likely names; when the week 8 backend arrives, keep the one name it really uses and drop the rest.

//The first field of `keys` the backend really sent
const pick = (raw: Raw, ...keys: string[]): unknown => {
    for (const key of keys) {
        if (raw[key] !== undefined && raw[key] !== null) return raw[key];
    }
    return undefined;
};

//A label may come as a string or as a number (an hour, a day of the month)
const text = (value: unknown): string | null => (typeof value === "number" ? String(value) : str(value));

const percent = (value: unknown): number => Math.min(100, Math.max(0, num(value)));

//«14», 14 and «14:00» all mean the hour 14; anything outside 0–23 is not an hour of the day
function parseHour(value: unknown): number | null {
    const hour = typeof value === "number" ? value : Number.parseInt(String(value ?? ""), 10);
    return Number.isInteger(hour) && hour >= 0 && hour <= 23 ? hour : null;
}

export function mapRevenue(data: unknown, period: RevenuePeriod): RevenueReport {
    const raw = isRaw(data) ? data : {};
    const points: RevenuePoint[] = asList(pick(raw, "chartData", "points", "data")).map((row, index) => ({
        label: text(pick(row, "label", "date", "bucket", "name", "hour")) ?? String(index + 1),
        revenue: num(pick(row, "revenue", "amount", "total", "value")),
    }));

    return {
        period,
        total: raw.totalRevenue !== undefined ? num(raw.totalRevenue) : points.reduce((sum, point) => sum + point.revenue, 0),
        points,
    };
}

export function mapUtilization(data: unknown): UtilizationReport {
    const raw = isRaw(data) ? data : {};

    //BLIND-W8: the load of every zone is not in the stub (it only has the average and the peak hours); `zones` is a guess
    const zones: ZoneLoad[] = asList(pick(raw, "zones", "zoneLoad", "byZone")).map((row) => ({
        zoneId: str(pick(row, "zoneId", "id")),
        zoneName: str(pick(row, "zoneName", "name", "zone")) ?? "—",
        percent: percent(pick(row, "percent", "utilizationPercent", "load", "workload")),
    }));

    //The backend may send only the peak hours, so the chart gets the whole day: an hour that was not sent is 0 %
    const known = new Map<number, number>();
    for (const row of asList(pick(raw, "peakHours", "hours", "byHour"))) {
        const hour = parseHour(pick(row, "hour", "time", "label"));
        if (hour !== null) known.set(hour, percent(pick(row, "percent", "utilizationPercent", "load", "value")));
    }
    const hours: HourLoad[] = known.size > 0 ? HOURS_OF_DAY.map((hour) => ({ hour, percent: known.get(hour) ?? 0 })) : [];

    return {
        averagePercent: percent(pick(raw, "averageUtilizationPercent", "averagePercent", "average")),
        zones,
        hours,
    };
}

export function mapBarSales(data: unknown): BarSalesReport {
    const raw = isRaw(data) ? data : {};
    const items: BarSaleItem[] = asList(pick(raw, "topProducts", "products", "items")).map((row) => ({
        name: str(pick(row, "name", "productName", "title", "product")) ?? "—",
        quantity: num(pick(row, "quantity", "count", "sold", "totalQuantity")),
        revenue: num(pick(row, "revenue", "amount", "total", "totalRevenue")),
    }));

    return { items };
}

function normalizeState(value: unknown): ScheduleState {
    const key = typeof value === "string" ? value.trim().toUpperCase() : "";
    if (["BUSY", "OCCUPIED", "ACTIVE", "ЗАЙНЯТО"].includes(key)) return "BUSY";
    if (["BOOKED", "RESERVED", "БРОНЬ"].includes(key)) return "BOOKED";
    if (["REPAIR", "MAINTENANCE", "OFFLINE", "РЕМОНТ"].includes(key)) return "REPAIR";
    return "FREE";
}

function mapDevice(row: Raw, index: number): ScheduleDevice {
    const byHour = new Map<number, ScheduleState>();
    for (const slot of asList(row.hours)) {
        const hour = parseHour(pick(slot, "hour", "time"));
        if (hour !== null) byHour.set(hour, normalizeState(pick(slot, "state", "status")));
    }
    const placeNumber = pick(row, "number");

    return {
        id: str(pick(row, "id", "placeId", "computerId")) ?? `device-${index}`,
        name: str(pick(row, "name", "label")) ?? (placeNumber !== undefined ? `Місце ${text(placeNumber)}` : "—"),
        hours: HOURS_OF_DAY.map((hour): ScheduleDeviceHour => ({ hour, state: byHour.get(hour) ?? "FREE" })),
    };
}

function mapScheduleZone(row: Raw, index: number): ScheduleZone {
    const byHour = new Map<number, { busyPlaces: number; totalPlaces: number }>();
    for (const slot of asList(row.hours)) {
        const hour = parseHour(pick(slot, "hour", "time"));
        if (hour !== null) {
            byHour.set(hour, {
                busyPlaces: num(pick(slot, "busyPlaces", "busy", "occupied")),
                totalPlaces: num(pick(slot, "totalPlaces", "total")),
            });
        }
    }

    return {
        id: str(pick(row, "zoneId", "id")) ?? `zone-${index}`,
        name: str(pick(row, "zoneName", "name")) ?? "—",
        hours: HOURS_OF_DAY.map((hour): ScheduleZoneHour => ({ hour, ...(byHour.get(hour) ?? { busyPlaces: 0, totalPlaces: 0 }) })),
        devices: asList(pick(row, "devices", "places", "computers")).map(mapDevice),
    };
}

//BLIND-W8: the whole schedule shape is a guess (the endpoint itself does not exist yet)
export function mapSchedule(data: unknown, date: string): ScheduleReport {
    const raw = isRaw(data) ? data : {};

    return {
        date: str(raw.date) ?? date,
        zones: asList(raw.zones).map(mapScheduleZone),
    };
}
