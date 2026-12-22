import { useState } from "react";
import { Button } from "../ui";
import { BarSalesChart, PeakHoursChart, RevenueChart, ScheduleGrid, ZoneLoadChart } from "../widgets/analytics";

const TABS = [
    { key: "revenue", label: "Виручка" },
    { key: "load", label: "Завантаженість" },
    { key: "bar", label: "Продажі бару" },
    { key: "schedule", label: "Розклад" },
] as const;

type TabKey = (typeof TABS)[number]["key"];

//Week 8: analytics. Every chart shows the aggregates of the API (GET /analytics/*), nothing is counted or hard-coded on the screen.
export function AnalyticsPage() {
    const [tab, setTab] = useState<TabKey>("revenue");

    return (
        <section className="flex flex-col gap-6">
            <h1 className="text-2xl font-semibold text-gray-900">Аналітика</h1>

            <div role="tablist" aria-label="Розділи" className="flex gap-2">
                {TABS.map((item) => (
                    <Button
                        key={item.key}
                        role="tab"
                        aria-selected={tab === item.key}
                        variant={tab === item.key ? "primary" : "secondary"}
                        size="sm"
                        onClick={() => setTab(item.key)}
                    >
                        {item.label}
                    </Button>
                ))}
            </div>

            {tab === "revenue" && <RevenueChart />}
            {tab === "load" && (
                <div className="grid gap-4 xl:grid-cols-2">
                    <ZoneLoadChart />
                    <PeakHoursChart />
                </div>
            )}
            {tab === "bar" && <BarSalesChart />}
            {tab === "schedule" && <ScheduleGrid />}
        </section>
    );
}
