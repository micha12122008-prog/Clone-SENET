//Week 8 (admin part: analytics and the live dashboard). Contract: backend/src/modules/analytics (AnalyticsController, ADMIN only).
//
//BLIND-W8: the backend in the archive is on week 7: AnalyticsController still returns the week-1 stubs (zeros, empty arrays,
//the text "немає даних"). Only the endpoint names and the top-level fields of those stubs are known; everything else below
//(the shape of a chart row, the zone load, the schedule) is a guess made from the ТЗ of week 8. Every such place is marked with
//`BLIND-W8` (search the admin code for it) so it can be re-checked when the week 8 backend arrives. The mappers in
//analytics.mappers.ts are tolerant on purpose: a missing field becomes 0 / an empty list, never an exception.

//The hours of one calendar day, 0–23 (the columns of the schedule and the bars of the peak hours)
export const HOURS_OF_DAY = Array.from({ length: 24 }, (_, hour) => hour);

//The periods of the revenue chart (ТЗ: day, week, month and year)
export const REVENUE_PERIODS = ["day", "week", "month", "year"] as const;
export type RevenuePeriod = (typeof REVENUE_PERIODS)[number];

//One bar / point of the revenue chart
export interface RevenuePoint {
    label: string;//«14:00», «пн», «12.12», «грудень» — the backend decides the bucket, the admin only shows it
    revenue: number;//UAH
}

export interface RevenueReport {
    period: RevenuePeriod;
    total: number;//UAH for the whole period
    points: RevenuePoint[];
}

//The load of one zone, 0–100 %
export interface ZoneLoad {
    zoneId: string | null;
    zoneName: string;
    percent: number;
}

//The load of one hour of the day, 0–100 % (the peak hours are the highest bars)
export interface HourLoad {
    hour: number;//0–23
    percent: number;
}

export interface UtilizationReport {
    averagePercent: number;
    zones: ZoneLoad[];
    hours: HourLoad[];
}

//One item of the bar sales chart
export interface BarSaleItem {
    name: string;
    quantity: number;
    revenue: number;//UAH
}

export interface BarSalesReport {
    items: BarSaleItem[];
}

//The state of a place in one hour of the schedule. The same four states as the place status of the club.
export const SCHEDULE_STATES = ["FREE", "BUSY", "BOOKED", "REPAIR"] as const;
export type ScheduleState = (typeof SCHEDULE_STATES)[number];

//Zone row: how loaded the zone is in every hour (busy places of total places)
export interface ScheduleZoneHour {
    hour: number;//0–23
    busyPlaces: number;
    totalPlaces: number;
}

//Device row: the state of one place in every hour
export interface ScheduleDeviceHour {
    hour: number;//0–23
    state: ScheduleState;
}

export interface ScheduleDevice {
    id: string;
    name: string;
    hours: ScheduleDeviceHour[];
}

export interface ScheduleZone {
    id: string;
    name: string;
    hours: ScheduleZoneHour[];
    devices: ScheduleDevice[];
}

//BLIND-W8: the schedule of zones and devices by hours for one calendar day
export interface ScheduleReport {
    date: string;//YYYY-MM-DD
    zones: ScheduleZone[];
}
