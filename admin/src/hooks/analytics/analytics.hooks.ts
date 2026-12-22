import { keepPreviousData, useQuery } from "@tanstack/react-query";
import { AnalyticsService } from "../../services/analytics/analytics.service";
import type { RevenuePeriod } from "../../services/analytics/analytics.types";
import { queryKeys } from "../queryKeys";

//Week 8: the charts of the analytics screen. Between the service and the screen there is always a TanStack Query hook
//(refetch, cache, isFetching, data), so a skeleton is shown while `data` is undefined.
const REFRESH_MS = 60_000;

//Switching the period keeps the previous chart on the screen until the new aggregate arrives (no flash of a skeleton)
export function useRevenue(period: RevenuePeriod) {
    return useQuery({
        queryKey: queryKeys.analytics.revenue(period),
        queryFn: () => AnalyticsService.getRevenue(period),
        placeholderData: keepPreviousData,
        refetchInterval: REFRESH_MS,
    });
}

//The load of the zones and the peak hours come from the same endpoint, so both charts share one query
export function useUtilization() {
    return useQuery({
        queryKey: queryKeys.analytics.utilization(),
        queryFn: () => AnalyticsService.getUtilization(),
        refetchInterval: REFRESH_MS,
    });
}

export function useBarSales() {
    return useQuery({
        queryKey: queryKeys.analytics.barSales(),
        queryFn: () => AnalyticsService.getBarSales(),
        refetchInterval: REFRESH_MS,
    });
}

//The schedule of one calendar day; switching the date keeps the previous grid until the new one arrives
export function useSchedule(date: string) {
    return useQuery({
        queryKey: queryKeys.analytics.schedule(date),
        queryFn: () => AnalyticsService.getSchedule(date),
        placeholderData: keepPreviousData,
        refetchInterval: REFRESH_MS,
    });
}
