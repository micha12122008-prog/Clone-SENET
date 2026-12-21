import { DashboardWidgets } from "../widgets/dashboard";

//Week 8: the widgets are live (GET /analytics/dashboard-summary). "Зміна" is the current calendar day.
export function DashboardPage() {
    return (
        <section className="flex flex-col gap-6">
            <h1 className="text-2xl font-semibold text-gray-900">Дашборд</h1>
            <DashboardWidgets />
        </section>
    );
}
