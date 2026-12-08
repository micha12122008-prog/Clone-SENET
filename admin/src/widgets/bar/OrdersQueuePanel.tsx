import { useCallback, useState } from "react";
import { Button, QueryState, Select, StatusBadge, Table, type Column } from "../../ui";
import { useOrders, useSetOrderStatus } from "../../hooks/bar/bar.hooks";
import type { BarOrder, OrderStatus } from "../../services/bar/bar.types";
import { ActionError, SectionHeader } from "../zones/SectionHeader";
import { OrderCreateModal } from "./OrderCreateModal";
import {
    ORDER_ADVANCE_LABEL,
    ORDER_PAYMENT_LABEL,
    ORDER_STATUSES,
    ORDER_STATUS_LABEL,
    ORDER_STATUS_NEXT,
    ORDER_STATUS_TONE,
    compareOrders,
    errorText,
    formatDateTime,
    formatUah,
    orderItemsSummary,
} from "./bar.labels";

//The order queue of the bar: the admin moves every order through all three statuses (new -> preparing -> issued)
//BLIND(W6): the queue and the status change sit on the week 1 skeleton endpoints, see api.config.ts
export function OrdersQueuePanel() {
    const [status, setStatus] = useState<OrderStatus | "">("");
    const [creating, setCreating] = useState(false);
    const [actionError, setActionError] = useState<string | null>(null);

    const query = useOrders();
    const setOrderStatus = useSetOrderStatus();

    const closeCreate = useCallback(() => setCreating(false), []);//stable: Modal re-subscribes its effects (and focus) when onClose changes

    const advance = (order: BarOrder, next: OrderStatus) => {
        setActionError(null);
        setOrderStatus.mutate({ id: order.id, status: next }, { onError: (e) => setActionError(errorText(e)) });
    };

    const isAdvancing = (id: string) => setOrderStatus.isPending && setOrderStatus.variables?.id === id;

    const columns: Column<BarOrder>[] = [
        { key: "createdAt", header: "Створено", render: (o) => (o.createdAt ? formatDateTime(o.createdAt) : "—") },
        {
            key: "place",
            header: "Місце / зал",
            render: (o) => (o.zoneName ? `${o.placeLabel} · ${o.zoneName}` : o.placeLabel),
        },
        { key: "client", header: "Клієнт", render: (o) => o.username },
        { key: "items", header: "Позиції", render: orderItemsSummary },
        { key: "total", header: "Сума", render: (o) => formatUah(o.totalAmount) },
        { key: "payment", header: "Оплата", render: (o) => (o.paymentMethod ? ORDER_PAYMENT_LABEL[o.paymentMethod] : "—") },
        {
            key: "status",
            header: "Статус",
            render: (o) => <StatusBadge tone={ORDER_STATUS_TONE[o.status]}>{ORDER_STATUS_LABEL[o.status]}</StatusBadge>,
        },
        {
            key: "actions",
            header: "",
            className: "text-right",
            render: (o) => {
                const next = ORDER_STATUS_NEXT[o.status];
                if (!next) return <span className="text-gray-400">—</span>;
                return (
                    <Button size="sm" loading={isAdvancing(o.id)} onClick={() => advance(o, next)}>
                        {ORDER_ADVANCE_LABEL[o.status]}
                    </Button>
                );
            },
        },
    ];

    return (
        <section className="flex flex-col gap-4">
            <SectionHeader
                title="Черга замовлень"
                isLoading={query.isLoading}
                isFetching={query.isFetching}
                onRefresh={() => void query.refetch()}
            >
                <Button size="sm" onClick={() => setCreating(true)}>
                    Нове замовлення
                </Button>
            </SectionHeader>

            <ActionError message={actionError} />

            <QueryState query={query}>
                {(orders) => (
                    <>
                        <div className="flex flex-wrap items-center gap-3">
                            <div className="w-56">
                                <Select
                                    aria-label="Фільтр за статусом"
                                    value={status}
                                    onChange={(e) => setStatus(e.target.value as OrderStatus | "")}
                                >
                                    <option value="">Усі статуси</option>
                                    {ORDER_STATUSES.map((value) => (
                                        <option key={value} value={value}>
                                            {ORDER_STATUS_LABEL[value]}
                                        </option>
                                    ))}
                                </Select>
                            </div>
                            {ORDER_STATUSES.map((value) => (
                                <StatusBadge key={value} tone={ORDER_STATUS_TONE[value]}>
                                    {ORDER_STATUS_LABEL[value]}: {orders.filter((o) => o.status === value).length}
                                </StatusBadge>
                            ))}
                        </div>

                        <Table
                            columns={columns}
                            data={orders.filter((o) => !status || o.status === status).sort(compareOrders)}
                            getRowId={(o) => o.id}
                            emptyText="Замовлень поки немає"
                        />
                    </>
                )}
            </QueryState>

            {creating && <OrderCreateModal onClose={closeCreate} />}
        </section>
    );
}
