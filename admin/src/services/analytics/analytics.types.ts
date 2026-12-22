//Week 8 (admin part: analytics and the live dashboard). Contract: backend/src/modules/analytics (AnalyticsController, ADMIN only,
//analytics.service.ts, dto/analytics.dto.ts). The shapes below are the models of the admin; analytics.mappers.ts turns the responses into them.

//The hours of one calendar day, 0–23 (the columns of the schedule and the bars of the hourly load)
export const HOURS_OF_DAY = Array.from({ length: 24 }, (_, hour) => hour);

//The periods of the revenue chart (the backend also knows `custom` with from / to; the screen does not use it)
export const REVENUE_PERIODS = ["day", "week", "month", "year"] as const;
export type RevenuePeriod = (typeof REVENUE_PERIODS)[number];

//One bar of the revenue chart. The bucket is an hour (day), a day (week, month) or a month (year): the backend decides it.
export interface RevenuePoint {
    label: string;//«14:00», «12-21», «2026-12»
    revenue: number;//UAH: sessions + bar (the backend counts them once)
    sessionsRevenue: number;
    barRevenue: number;
}

export interface RevenueReport {
    period: RevenuePeriod;
    total: number;//UAH for the whole period
    sessionsTotal: number;
    barTotal: number;
    points: RevenuePoint[];
}

//The load of one zone, 0–100 %
export interface ZoneLoad {
    zoneId: string;
    zoneName: string;
    percent: number;
}

//The load of one hour of the day, 0–100 %; `isPeak` marks the peak hours that the backend picked
export interface HourLoad {
    hour: number;//0–23
    percent: number;
    isPeak: boolean;
}

export interface UtilizationReport {
    averagePercent: number;
    zones: ZoneLoad[];
    hours: HourLoad[];//always the 24 hours of the day, or an empty list when the backend sent none
}

//One item of the bar sales chart (a product of the menu)
export interface BarSaleItem {
    id: string;
    name: string;
    category: string;
    quantity: number;//portions sold
    revenue: number;//UAH
}

export interface BarSalesReport {
    items: BarSaleItem[];
}

//The state of a place in one hour of the schedule. The same four states as the place status of the club.
export const SCHEDULE_STATES = ["FREE", "BUSY", "BOOKED", "REPAIR"] as const;
export type ScheduleState = (typeof SCHEDULE_STATES)[number];

//Zone row: how the places of the zone are used in one hour
export interface ScheduleZoneHour {
    hour: number;//0–23
    busyPlaces: number;
    bookedPlaces: number;
    freePlaces: number;
    maintenancePlaces: number;
    percent: number;//(busy + booked) of the working places, 0–100
}

//Device row: the state of one place in one hour
export interface ScheduleDeviceHour {
    hour: number;//0–23
    state: ScheduleState;
    userLabel: string | null;//the client of the session / the booking, if there is one
}

export interface ScheduleDevice {
    id: string;
    name: string;
    hours: ScheduleDeviceHour[];
}

export interface ScheduleZone {
    id: string;
    name: string;
    totalPlaces: number;
    hours: ScheduleZoneHour[];
    devices: ScheduleDevice[];
}

//GET /analytics/schedule: the schedule of zones and devices by hours for one calendar day (the club time zone, Europe/Kyiv)
export interface ScheduleReport {
    date: string;//YYYY-MM-DD
    zones: ScheduleZone[];
}
