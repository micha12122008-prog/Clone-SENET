import { useState } from "react";
import { Bar, BarChart, CartesianGrid, Legend, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { Button } from "../../ui";
import { useRevenue } from "../../hooks/analytics/analytics.hooks";
import { REVENUE_PERIODS, type RevenuePeriod } from "../../services/analytics/analytics.types";
import { ChartCard, EmptyChart } from "./ChartCard";
import { PERIOD_LABEL, formatUah } from "./analytics.labels";

//Revenue for a day, a week, a month and a year (GET /analytics/revenue?period=). The numbers are aggregates of the backend, nothing is counted here:
//the bars are stacked sessions + bar, which the backend counts once (no double counting).
export function RevenueChart() {
    const [period, setPeriod] = useState<RevenuePeriod>("week");
    const query = useRevenue(period);

    return (
        <ChartCard
            title="Виручка"
            caption={
                query.data
                    ? `Разом: ${formatUah(query.data.total)} (сесії ${formatUah(query.data.sessionsTotal)} · бар ${formatUah(query.data.barTotal)})`
                    : undefined
            }
            query={query}
            toolbar={
                <div role="group" aria-label="Період" className="flex gap-1">
                    {REVENUE_PERIODS.map((code) => (
                        <Button
                            key={code}
                            size="sm"
                            variant={period === code ? "primary" : "secondary"}
                            aria-pressed={period === code}
                            onClick={() => setPeriod(code)}
                        >
                            {PERIOD_LABEL[code]}
                        </Button>
                    ))}
                </div>
            }
        >
            {(report) =>
                report.total === 0 ? (
                    <EmptyChart />
                ) : (
                    <div className="h-64">
                        <ResponsiveContainer width="100%" height="100%">
                            <BarChart data={report.points} margin={{ top: 8, right: 8, bottom: 0, left: 0 }}>
                                <CartesianGrid strokeDasharray="3 3" vertical={false} />
                                <XAxis dataKey="label" tick={{ fontSize: 12 }} />
                                <YAxis tick={{ fontSize: 12 }} width={56} />
                                <Tooltip formatter={(value) => formatUah(Number(value))} />
                                <Legend />
                                <Bar dataKey="sessionsRevenue" name="Сесії" stackId="revenue" fill="#2563eb" />
                                <Bar dataKey="barRevenue" name="Бар" stackId="revenue" fill="#d97706" radius={[4, 4, 0, 0]} />
                            </BarChart>
                        </ResponsiveContainer>
                    </div>
                )
            }
        </ChartCard>
    );
}
