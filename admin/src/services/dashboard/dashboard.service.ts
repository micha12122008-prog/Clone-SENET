import { AnalyticsService } from "../analytics/analytics.service";
import { asList, isRaw, num, str, type Raw } from "../api/raw";
import type {
    DashboardSnapshot,
    NotificationItem,
    NotificationsValue,
    WidgetData,
} from "./dashboard.types";

const NO_DATA = { status: "no-data" } as const;

const dayFormatter = new Intl.DateTimeFormat("uk-UA", {
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
});

//The day the backend counts as "зміна": the current calendar day of the club (Europe/Kyiv), `shift.date` = YYYY-MM-DD.
//The label is built from that date, so the caption always matches the revenue next to it; without it the browser day is used.
function dayLabel(summary: Raw): string {
    const shift = isRaw(summary.shift) ? summary.shift : null;
    const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(str(shift?.date) ?? "");
    return match ? `${match[3]}.${match[2]}.${match[1]}` : dayFormatter.format(new Date());
}

const block = (summary: Raw, key: string): Raw | null => (isRaw(summary[key]) ? summary[key] : null);

function ready<T>(value: T): WidgetData<T> {
    return { status: "ready", value };
}

function mapNotificationItems(value: unknown): NotificationItem[] {
    return asList(value).map((row, index) => ({
        id: str(row.id) ?? `notification-${index}`,
        title: str(row.title) ?? str(row.message) ?? "—",
    }));
}

//The widgets of the dashboard are the numbers of GET /analytics/dashboard-summary (ADMIN), not hard-coded values.
//A zero is a real number (no active sessions, no revenue yet today) and is shown as 0; "немає даних" is only for a club with no working places.
export const DashboardService = {
    async getSnapshot(): Promise<DashboardSnapshot> {
        const data = await AnalyticsService.getSummary();
        const summary = isRaw(data) ? data : {};

        const workload = block(summary, "workload");
        const sessions = block(summary, "activeSessions");
        const revenue = block(summary, "shiftRevenue");
        const notifications = block(summary, "notifications");

        const unreadNotifications: WidgetData<NotificationsValue> = notifications
            ? ready({ unread: num(notifications.unreadCount), items: mapNotificationItems(notifications.items) })
            : NO_DATA;

        return {
            //"Зміна" is the current calendar day (ТЗ), not a staff shift
            dayLabel: dayLabel(summary),
            occupancy:
                workload && num(workload.operationalPlaces) > 0
                    ? ready({
                          percent: num(workload.currentPercent),
                          busyPlaces: num(workload.occupiedPlaces),
                          totalPlaces: num(workload.operationalPlaces),
                      })
                    : NO_DATA,
            activeSessions: sessions ? ready({ count: num(sessions.count) }) : NO_DATA,
            shiftRevenue: revenue ? ready({ amount: num(revenue.amount) }) : NO_DATA,
            notifications: unreadNotifications,
        };
    },
};
