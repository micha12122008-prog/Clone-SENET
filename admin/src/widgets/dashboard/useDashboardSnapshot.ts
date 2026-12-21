import { useQuery } from "@tanstack/react-query";
import { DashboardService } from "../../services/dashboard/dashboard.service";

//Week 8: the widgets are live — the snapshot is reloaded every 30 seconds (and the calendar day label with it)
const REFRESH_MS = 30_000;

export function useDashboardSnapshot() {
    return useQuery({
        queryKey: ["dashboard", "snapshot"],
        queryFn: () => DashboardService.getSnapshot(),
        refetchInterval: REFRESH_MS,
    });
}
