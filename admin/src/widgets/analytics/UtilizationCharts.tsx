import { Bar, BarChart, CartesianGrid, Cell, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { useUtilization } from "../../hooks/analytics/analytics.hooks";
import { ChartCard, EmptyChart } from "./ChartCard";
import { hourLabel } from "./analytics.labels";

const percentFormatter = (value: unknown) => `${Number(value)}%`;

//The load of the zones (GET /analytics/utilization). The zone chart and the peak hours chart share one query.
export function ZoneLoadChart() {
    const query = useUtilization();

    return (
        <ChartCard
            title="Завантаженість зон"
            caption={query.data ? `Середня завантаженість: ${query.data.averagePercent}%` : undefined}
            query={query}
        >
            {(report) =>
                report.zones.length === 0 ? (
                    <EmptyChart />
                ) : (
                    <div className="h-64">
                        <ResponsiveContainer width="100%" height="100%">
                            <BarChart data={report.zones} margin={{ top: 8, right: 8, bottom: 0, left: 0 }}>
                                <CartesianGrid strokeDasharray="3 3" vertical={false} />
                                <XAxis dataKey="zoneName" tick={{ fontSize: 12 }} />
                                <YAxis domain={[0, 100]} unit="%" tick={{ fontSize: 12 }} width={48} />
                                <Tooltip formatter={percentFormatter} />
                                <Bar dataKey="percent" name="Завантаженість" fill="#16a34a" radius={[4, 4, 0, 0]} />
                            </BarChart>
                        </ResponsiveContainer>
                    </div>
                )
            }
        </ChartCard>
    );
}

//Peak hours: the load by the hour of the day; the three busiest hours are highlighted
const PEAK_COUNT = 3;

export function PeakHoursChart() {
    const query = useUtilization();

    return (
        <ChartCard title="Пікові години" caption="Завантаженість за годинами доби" query={query}>
            {(report) => {
                if (report.hours.length === 0) return <EmptyChart />;

                const peaks = new Set(
                    [...report.hours]
                        .filter((h) => h.percent > 0)
                        .sort((a, b) => b.percent - a.percent)
                        .slice(0, PEAK_COUNT)
                        .map((h) => h.hour),
                );
                const data = report.hours.map((h) => ({ ...h, label: hourLabel(h.hour) }));

                return (
                    <div className="h-64">
                        <ResponsiveContainer width="100%" height="100%">
                            <BarChart data={data} margin={{ top: 8, right: 8, bottom: 0, left: 0 }}>
                                <CartesianGrid strokeDasharray="3 3" vertical={false} />
                                <XAxis dataKey="label" tick={{ fontSize: 11 }} interval={2} />
                                <YAxis domain={[0, 100]} unit="%" tick={{ fontSize: 12 }} width={48} />
                                <Tooltip formatter={percentFormatter} />
                                <Bar dataKey="percent" name="Завантаженість" radius={[4, 4, 0, 0]}>
                                    {data.map((h) => (
                                        <Cell key={h.hour} fill={peaks.has(h.hour) ? "#dc2626" : "#93c5fd"} />
                                    ))}
                                </Bar>
                            </BarChart>
                        </ResponsiveContainer>
                    </div>
                );
            }}
        </ChartCard>
    );
}
