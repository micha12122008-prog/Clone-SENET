import { useState } from "react";
import { Button } from "../ui";
import { useMenu } from "../hooks/bar/bar.hooks";
import { BalanceJournalPanel, MenuPanel, OrdersQueuePanel } from "../widgets/bar";
import { BAR_PROMO_LINE } from "../widgets/bar/bar.labels";

const TABS = [
    { key: "orders", label: "Черга замовлень" },
    { key: "menu", label: "Меню" },
    { key: "journal", label: "Журнал балансу" },
] as const;

type TabKey = (typeof TABS)[number]["key"];

//Week 6: the bar. The menu, the order queue (new -> preparing -> issued) and the balance journal with order charges
export function BarPage() {
    const [tab, setTab] = useState<TabKey>("orders");
    //The one static promo line comes from the server (GET /store/menu); the same query is shared with the menu tab
    const promo = useMenu().data?.promo ?? BAR_PROMO_LINE;

    return (
        <section className="flex flex-col gap-6">
            <div className="flex flex-col gap-2">
                <h1 className="text-2xl font-semibold text-gray-900">Бар</h1>
                {/* ТЗ: один статичний рядок акції, без механіки */}
                <p className="rounded-lg bg-amber-50 px-3 py-2 text-sm text-amber-900">{promo}</p>
            </div>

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

            {tab === "orders" && <OrdersQueuePanel />}
            {tab === "menu" && <MenuPanel />}
            {tab === "journal" && <BalanceJournalPanel />}
        </section>
    );
}
