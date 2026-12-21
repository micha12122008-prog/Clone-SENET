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

//Week 8: the aggregates for the charts (backend: AnalyticsController, ADMIN only).
//BLIND-W8: the week 7 backend answers with the week-1 stubs; the real aggregates arrive with the week 8 backend (see analytics.types.ts).
export const AnalyticsService = {
    //The raw summary of the dashboard widgets; the dashboard service turns it into the widget states
    async getSummary(): Promise<unknown> {
        return unwrap(await http.get<Envelope<unknown>>(analyticsSummaryUrl()));
    },

    //BLIND-W8: `period=year` is not in the stub (day | week | month | custom)
    async getRevenue(period: RevenuePeriod): Promise<RevenueReport> {
        return mapRevenue(unwrap(await http.get<Envelope<unknown>>(analyticsRevenueUrl(), { params: { period } })), period);
    },

    async getUtilization(): Promise<UtilizationReport> {
        return mapUtilization(unwrap(await http.get<Envelope<unknown>>(analyticsUtilizationUrl())));
    },

    //The bar sales are the `topProducts` of GET /analytics/popular
    async getBarSales(): Promise<BarSalesReport> {
        return mapBarSales(unwrap(await http.get<Envelope<unknown>>(analyticsPopularUrl())));
    },

    //BLIND-W8: GET /analytics/schedule?date= does not exist in the backend yet, so it answers 404 until week 8
    async getSchedule(date: string): Promise<ScheduleReport> {
        return mapSchedule(unwrap(await http.get<Envelope<unknown>>(analyticsScheduleUrl(), { params: { date } })), date);
    },
};
