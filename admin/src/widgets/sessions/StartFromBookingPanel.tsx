import { useState } from "react";
import { Button, QueryState, StatusBadge, Table, type Column } from "../../ui";
import { useBookings } from "../../hooks/bookings/bookings.hooks";
import { useSessionsJournal, useStartSessionFromBooking } from "../../hooks/sessions/sessions.hooks";
import type { Booking } from "../../services/bookings/bookings.types";
import { todayLocalDate } from "../bookings/bookings.labels";
import { ActionError, SectionHeader } from "../zones/SectionHeader";
import { errorText, formatDateTime, formatUah } from "./sessions.labels";

//Today's confirmed bookings: the admin starts a session from the booking (check-in itself still does not start it)
export function StartFromBookingPanel({ zoneId }: { zoneId: string }) {
    const [date] = useState(todayLocalDate);
    const [actionError, setActionError] = useState<string | null>(null);

    const query = useBookings({ date, zoneId: zoneId || undefined, status: "CONFIRMED" });
    const journalQuery = useSessionsJournal();
    const start = useStartSessionFromBooking();

    //Only the journal has `bookingId`: a booking that already has a session cannot be started again (the backend answers 409)
    const startedBookingIds = new Set((journalQuery.data ?? []).map((s) => s.bookingId).filter(Boolean));

    const handleStart = (booking: Booking) => {
        setActionError(null);
        start.mutate(booking.id, { onError: (e) => setActionError(errorText(e)) });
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
                <Button size="sm" loading={start.isPending && start.variables === b.id} onClick={() => handleStart(b)}>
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
