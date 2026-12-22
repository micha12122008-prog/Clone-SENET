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

//The single adapter between the AnalyticsController responses (analytics.service.ts of the backend) and the admin models.
//A field that is missing becomes 0 / an empty list, never an exception.

const percent = (value: unknown): number => Math.min(100, Math.max(0, num(value)));

//A bucket without an hour (or with a number outside 0–23) is not an hour of the day
function parseHour(value: unknown): number | null {
    const hour = typeof value === "number" ? value : Number.parseInt(String(value ?? ""), 10);
    return Number.isInteger(hour) && hour >= 0 && hour <= 23 ? hour : null;
}

//GET /analytics/revenue?period=: `chartData` is a list of buckets { label, date, sessionsRevenue, barRevenue, revenue, transactionsCount }
export function mapRevenue(data: unknown, period: RevenuePeriod): RevenueReport {
    const raw = isRaw(data) ? data : {};
    const points: RevenuePoint[] = asList(raw.chartData).map((row, index) => ({
        label: str(row.label) ?? String(index + 1),
        revenue: num(row.revenue),
        sessionsRevenue: num(row.sessionsRevenue),
        barRevenue: num(row.barRevenue),
    }));

    return {
        period,
        total: num(raw.totalRevenue),
        sessionsTotal: num(raw.sessionsRevenue),
        barTotal: num(raw.barRevenue),
        points,
    };
}

//GET /analytics/utilization: `byZone` (the load of every zone), `hourlyBreakdown` (the 24 hours of the day), `peakHours` (the busiest hours)
export function mapUtilization(data: unknown): UtilizationReport {
    const raw = isRaw(data) ? data : {};

    const zones: ZoneLoad[] = asList(raw.byZone).map((row) => ({
        zoneId: str(row.zoneId) ?? "",
        zoneName: str(row.zoneName) ?? "—",
        percent: percent(row.utilizationPercent),
    }));

    const peaks = new Set<number>();
    for (const row of asList(raw.peakHours)) {
        const hour = parseHour(row.hour);
        if (hour !== null) peaks.add(hour);
    }

    const hours: HourLoad[] = [];
    for (const row of asList(raw.hourlyBreakdown)) {
        const hour = parseHour(row.hour);
        if (hour !== null) hours.push({ hour, percent: percent(row.utilizationPercent), isPeak: peaks.has(hour) });
    }

    return { averagePercent: percent(raw.averageUtilizationPercent), zones, hours };
}

//GET /analytics/popular: the bar sales are `topProducts` { menuItemId, name, category, quantitySold, revenue, ordersCount }
export function mapBarSales(data: unknown): BarSalesReport {
    const raw = isRaw(data) ? data : {};
    const items: BarSaleItem[] = asList(raw.topProducts).map((row, index) => ({
        id: str(row.menuItemId) ?? `product-${index}`,
        name: str(row.name) ?? "—",
        category: str(row.category) ?? "",
        quantity: num(row.quantitySold),
        revenue: num(row.revenue),
    }));

    return { items };
}

//The backend sends the state in lower case: free / busy / booked / maintenance
function normalizeState(value: unknown): ScheduleState {
    const key = typeof value === "string" ? value.trim().toLowerCase() : "";
    if (key === "busy") return "BUSY";
    if (key === "booked") return "BOOKED";
    if (key === "maintenance") return "REPAIR";
    return "FREE";
}

function mapDevice(row: Raw, index: number): ScheduleDevice {
    const byHour = new Map<number, ScheduleDeviceHour>();
    for (const slot of asList(row.hourly)) {
        const hour = parseHour(slot.hour);
        if (hour !== null) byHour.set(hour, { hour, state: normalizeState(slot.state), userLabel: str(slot.userLabel) });
    }

    return {
        id: str(row.placeId) ?? `device-${index}`,
        name: str(row.name) ?? "—",
        hours: HOURS_OF_DAY.map((hour): ScheduleDeviceHour => byHour.get(hour) ?? { hour, state: "FREE", userLabel: null }),
    };
}

function mapZoneHours(row: Raw): ScheduleZoneHour[] {
    const byHour = new Map<number, ScheduleZoneHour>();
    for (const slot of asList(row.hourly)) {
        const hour = parseHour(slot.hour);
        if (hour !== null) {
            byHour.set(hour, {
                hour,
                busyPlaces: num(slot.busyPlaces),
                bookedPlaces: num(slot.bookedPlaces),
                freePlaces: num(slot.freePlaces),
                maintenancePlaces: num(slot.maintenancePlaces),
                percent: percent(slot.utilizationPercent),
            });
        }
    }

    return HOURS_OF_DAY.map(
        (hour): ScheduleZoneHour =>
            byHour.get(hour) ?? { hour, busyPlaces: 0, bookedPlaces: 0, freePlaces: 0, maintenancePlaces: 0, percent: 0 },
    );
}

//GET /analytics/schedule?date=: the zones and the devices come as two flat lists, a device knows its `zoneId`
export function mapSchedule(data: unknown, date: string): ScheduleReport {
    const raw = isRaw(data) ? data : {};

    const devicesByZone = new Map<string, ScheduleDevice[]>();
    asList(raw.devices).forEach((row, index) => {
        const zoneId = str(row.zoneId) ?? "";
        devicesByZone.set(zoneId, [...(devicesByZone.get(zoneId) ?? []), mapDevice(row, index)]);
    });

    const zones: ScheduleZone[] = asList(raw.zones).map((row, index) => {
        const id = str(row.zoneId) ?? `zone-${index}`;
        return {
            id,
            name: str(row.zoneName) ?? "—",
            totalPlaces: num(row.totalPlaces),
            hours: mapZoneHours(row),
            devices: devicesByZone.get(id) ?? [],
        };
    });

    return { date: str(raw.date) ?? date, zones };
}
