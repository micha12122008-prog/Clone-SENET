import type { RevenuePeriod, ScheduleState } from "../../services/analytics/analytics.types";
export { errorText, formatUah } from "../zones/zones.labels";//Formatters are already in the zones — no need to duplicate

export const PERIOD_LABEL: Record<RevenuePeriod, string> = {
    day: "День",
    week: "Тиждень",
    month: "Місяць",
    year: "Рік",
};

export const SCHEDULE_STATE_LABEL: Record<ScheduleState, string> = {
    FREE: "Вільно",
    BUSY: "Зайнято",
    BOOKED: "Бронь",
    REPAIR: "Ремонт",
};

//Colors of the schedule cells; the same four states as the place statuses of the club
export const SCHEDULE_STATE_CLASS: Record<ScheduleState, string> = {
    FREE: "bg-green-200",
    BUSY: "bg-red-400",
    BOOKED: "bg-yellow-300",
    REPAIR: "bg-gray-400",
};

export const hourLabel = (hour: number): string => `${String(hour).padStart(2, "0")}:00`;

//The calendar day of the club desk in the local time (not UTC), as YYYY-MM-DD for <input type="date">
export function todayLocalDate(): string {
    const now = new Date();
    const month = String(now.getMonth() + 1).padStart(2, "0");
    const day = String(now.getDate()).padStart(2, "0");
    return `${now.getFullYear()}-${month}-${day}`;
}

//The color of a zone cell by the share of busy places
export function loadClass(busyPlaces: number, totalPlaces: number): string {
    if (totalPlaces <= 0) return "bg-gray-100";
    const share = busyPlaces / totalPlaces;
    if (share === 0) return "bg-green-100";
    if (share < 0.34) return "bg-green-300";
    if (share < 0.67) return "bg-yellow-300";
    return "bg-red-400";
}
