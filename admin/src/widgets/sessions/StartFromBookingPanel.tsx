import { useState } from "react";
import { Button, QueryState, StatusBadge, Table, type Column } from "../../ui";
import { useBookings } from "../../hooks/bookings/bookings.hooks";
import { useActiveSessions, useStartSession } from "../../hooks/sessions/sessions.hooks";
import type { Booking } from "../../services/bookings/bookings.types";
import { todayLocalDate } from "../bookings/bookings.labels";
import { ActionError, SectionHeader } from "../zones/SectionHeader";
import { errorText, formatDateTime, formatUah } from "./sessions.labels";

//Today's confirmed bookings: the admin starts a session from the booking (check-in itself still does not start it)
export function StartFromBookingPanel({ zoneId }: { zoneId: string }) {
    const [date] = useState(todayLocalDate);
    const [actionError, setActionError] = useState<string | null>(null);

    const query = useBookings({ date, zoneId: zoneId || undefined, status: "CONFIRMED" });
    const activeQuery = useActiveSessions();
    const start = useStartSession();

    //[BLIND-W5] `bookingId` in the active session is expected from the week 5 backend; until then no booking is hidden here
    const startedBookingIds = new Set((activeQuery.data ?? []).map((s) => s.bookingId).filter(Boolean));

    const handleStart = (booking: Booking) => {
        setActionError(null);
        start.mutate(
            {
                bookingId: booking.id,
                computerId: booking.placeId,
                tariffId: booking.tariffId,
                userId: booking.userId,
            },
            { onError: (e) => setActionError(errorText(e)) },
        );
    };

    const columns: Column<Booking>[] = [
        { key: "time", header: "Час", render: (b) => `${formatDateTime(b.startTime)} – ${formatDateTime(b.endTime)}` },
        { key: "client", header: "Клієнт", render: (b) => `${b.clientName} · ${b.phone}` },
        { key: "place", header: "Місце", render: (b) => `${b.zoneName}, ${b.computerName}` },
        { key: "tariff", header: "Тариф", render: (b) => b.tariffName },
        {
            key: "payment",
            header: "Оплата",
            render: (b) => (
                <StatusBadge tone={b.isPaidOnline ? "success" : "warning"}>
                    {b.isPaidOnline ? "Оплачено" : `На місці · ${formatUah(b.prepaidAmount)}`}
                </StatusBadge>
            ),
        },
        {
            key: "actions",
            header: "",
            className: "text-right",
            render: (b) => (
                <Button
                    size="sm"
                    loading={start.isPending && start.variables?.bookingId === b.id}
                    onClick={() => handleStart(b)}
                >
                    Старт
                </Button>
            ),
        },
    ];

    return (
        <section className="flex flex-col gap-4">
            <SectionHeader
                title="Старт з броні"
                isLoading={query.isLoading}
                isFetching={query.isFetching}
                onRefresh={() => void query.refetch()}
            />

            <ActionError message={actionError} />

            <QueryState query={query}>
                {(bookings) => (
                    <Table
                        columns={columns}
                        data={bookings.filter((b) => !startedBookingIds.has(b.id))}
                        getRowId={(b) => b.id}
                        emptyText="Підтверджених броней на сьогодні немає"
                    />
                )}
            </QueryState>
        </section>
    );
}
