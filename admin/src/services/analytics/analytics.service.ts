import {
    analyticsPopularUrl,
    analyticsRevenueUrl,
    analyticsScheduleUrl,
    analyticsSummaryUrl,
    analyticsUtilizationUrl,
} from "../../config/api.config";
import { http } from "../api/http-client";
import { unwrap, type Envelope } from "../api/envelope";
import { mapBarSales, mapRevenue, mapSchedule, mapUtilization } from "./analytics.mappers";
import type {
    BarSalesReport,
    RevenuePeriod,
    RevenueReport,
    ScheduleReport,
    UtilizationReport,
} from "./analytics.types";

//The number of the best products of the bar chart (the backend accepts 1–20, the default is 5)
const BAR_SALES_LIMIT = 10;

//Week 8: the aggregates for the charts (backend: AnalyticsController, ADMIN only).
//The backend validates the query with forbidNonWhitelisted, so only the parameters of its DTOs are sent.
export const AnalyticsService = {
    //The raw summary of the dashboard widgets; the dashboard service turns it into the widget states
    async getSummary(): Promise<unknown> {
        return unwrap(await http.get<Envelope<unknown>>(analyticsSummaryUrl()));
    },

    //period = day | week | month | year (RevenueQueryDto); the buckets are hours, days or months
    async getRevenue(period: RevenuePeriod): Promise<RevenueReport> {
        return mapRevenue(unwrap(await http.get<Envelope<unknown>>(analyticsRevenueUrl(), { params: { period } })), period);
    },

    //The load of the zones and of the hours of the last 7 days (UtilizationQueryDto, period=week)
    async getUtilization(): Promise<UtilizationReport> {
        return mapUtilization(unwrap(await http.get<Envelope<unknown>>(analyticsUtilizationUrl(), { params: { period: "week" } })));
    },

    //The bar sales are the `topProducts` of GET /analytics/popular for the last month (PopularQueryDto)
    async getBarSales(): Promise<BarSalesReport> {
        return mapBarSales(
            unwrap(await http.get<Envelope<unknown>>(analyticsPopularUrl(), { params: { period: "month", limit: BAR_SALES_LIMIT } })),
        );
    },

    //The schedule of one calendar day, `date` = YYYY-MM-DD (ScheduleQueryDto)
    async getSchedule(date: string): Promise<ScheduleReport> {
        return mapSchedule(unwrap(await http.get<Envelope<unknown>>(analyticsScheduleUrl(), { params: { date } })), date);
    },
};
