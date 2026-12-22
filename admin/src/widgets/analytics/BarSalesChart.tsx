import { Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { useBarSales } from "../../hooks/analytics/analytics.hooks";
import { ChartCard, EmptyChart } from "./ChartCard";
import { formatUah } from "./analytics.labels";

//Bar sales (the `topProducts` of GET /analytics/popular, last month): how many portions were sold, and the revenue in the tooltip
export function BarSalesChart() {
    const query = useBarSales();

    return (
        <ChartCard title="Продажі бару" caption="Найпопулярніші позиції меню за місяць" query={query}>
            {(report) =>
                report.items.length === 0 ? (
                    <EmptyChart />
                ) : (
                    <div className="h-72">
                        <ResponsiveContainer width="100%" height="100%">
                            <BarChart data={report.items} layout="vertical" margin={{ top: 8, right: 16, bottom: 0, left: 8 }}>
                                <CartesianGrid strokeDasharray="3 3" horizontal={false} />
                                <XAxis type="number" allowDecimals={false} tick={{ fontSize: 12 }} />
                                <YAxis type="category" dataKey="name" width={120} tick={{ fontSize: 12 }} />
                                <Tooltip
                                    formatter={(value, name, item) => {
                                        const revenue = (item?.payload as { revenue?: number } | undefined)?.revenue ?? 0;
                                        return [`${Number(value)} шт. · ${formatUah(revenue)}`, name];
                                    }}
                                />
                                <Bar dataKey="quantity" name="Продано, шт." fill="#d97706" radius={[0, 4, 4, 0]} />
                            </BarChart>
                        </ResponsiveContainer>
                    </div>
                )
            }
        </ChartCard>
    );
}
