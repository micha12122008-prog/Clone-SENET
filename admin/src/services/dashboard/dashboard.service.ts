import { AnalyticsService } from "../analytics/analytics.service";
import { asList, isRaw, num, str, type Raw } from "../api/raw";
import type {
    DashboardSnapshot,
    NotificationItem,
    NotificationsValue,
    WidgetData,
} from "./dashboard.types";

const NO_DATA = { status: "no-data" } as const;

//The text the week-1 stub of GET /analytics/dashboard-summary puts into every block that has no live numbers yet
const NO_DATA_TEXT = "немає даних";

const dayFormatter = new Intl.DateTimeFormat("uk-UA", {
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
});

//A block is "no data" when the backend did not send it or still marks it with the stub text.
//BLIND-W8: the week 7 backend only returns the stub; if the week 8 backend drops the `text` field, a block is simply always ready.
function block(summary: Raw, key: string): Raw | null {
    const value = summary[key];
    if (!isRaw(value)) return null;
    return typeof value.text === "string" && value.text.trim().toLowerCase() === NO_DATA_TEXT ? null : value;
}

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
//BLIND-W8: the field names are those of the week-1 stub (workload, activeSessions, shiftRevenue, notifications, computers);
//the stub always answers 200 with zeros, so the widgets show "немає даних" until the week 8 backend sends live numbers.
export const DashboardService = {
    async getSnapshot(): Promise<DashboardSnapshot> {
        const data = await AnalyticsService.getSummary();
        const summary = isRaw(data) ? data : {};

        const workload = block(summary, "workload");
        const computers = isRaw(summary.computers) ? summary.computers : null;
        const sessions = block(summary, "activeSessions");
        const revenue = block(summary, "shiftRevenue");
        const notifications = block(summary, "notifications");

        const unreadNotifications: WidgetData<NotificationsValue> = notifications
            ? ready({ unread: num(notifications.unreadCount), items: mapNotificationItems(notifications.items) })
            : NO_DATA;

        return {
            //"Зміна" is the current calendar day (ТЗ), not a staff shift: the label is recomputed on every refetch
            dayLabel: dayFormatter.format(new Date()),
            occupancy:
                workload && computers
                    ? ready({
                          percent: num(workload.currentPercent),
                          busyPlaces: num(computers.busy),
                          totalPlaces: num(computers.total),
                      })
                    : NO_DATA,
            activeSessions: sessions ? ready({ count: num(sessions.count) }) : NO_DATA,
            shiftRevenue: revenue ? ready({ amount: num(revenue.amount) }) : NO_DATA,
            notifications: unreadNotifications,
        };
    },
};
