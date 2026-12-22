import { Fragment, useState } from "react";
import { Button, Input } from "../../ui";
import { useSchedule } from "../../hooks/analytics/analytics.hooks";
import { HOURS_OF_DAY, SCHEDULE_STATES } from "../../services/analytics/analytics.types";
import { ChartCard, EmptyChart } from "./ChartCard";
import { SCHEDULE_STATE_CLASS, SCHEDULE_STATE_LABEL, hourLabel, loadClass, todayLocalDate } from "./analytics.labels";

//The schedule of zones and devices by hours for one calendar day. A zone row shows how many places are busy in every hour;
//a zone can be opened to see its devices (every device has one of the four place states in every hour).
//Data: GET /analytics/schedule?date=YYYY-MM-DD (the club day, Europe/Kyiv).
export function ScheduleGrid() {
    const [date, setDate] = useState(todayLocalDate);
    const [openedZones, setOpenedZones] = useState<ReadonlySet<string>>(new Set());
    const query = useSchedule(date);

    const toggleZone = (id: string) =>
        setOpenedZones((prev) => {
            const next = new Set(prev);
            if (!next.delete(id)) next.add(id);
            return next;
        });

    return (
        <ChartCard
            title="Розклад зон і пристроїв"
            caption="Зайнятість по годинах доби"
            query={query}
            toolbar={
                <div className="w-44">
                    <Input
                        type="date"
                        aria-label="Дата розкладу"
                        value={date}
                        onChange={(e) => e.target.value && setDate(e.target.value)}
                    />
                </div>
            }
        >
            {(report) =>
                report.zones.length === 0 ? (
                    <EmptyChart />
                ) : (
                    <div className="flex flex-col gap-3">
                        <ul className="flex flex-wrap gap-3 text-xs text-gray-600">
                            {SCHEDULE_STATES.map((state) => (
                                <li key={state} className="flex items-center gap-1">
                                    <span className={`inline-block size-3 rounded-sm ${SCHEDULE_STATE_CLASS[state]}`} />
                                    {SCHEDULE_STATE_LABEL[state]}
                                </li>
                            ))}
                        </ul>

                        <div className="overflow-x-auto">
                            <table className="w-full border-separate border-spacing-0.5 text-xs">
                                <thead>
                                    <tr>
                                        <th className="min-w-36 text-left font-medium text-gray-600">Зона / пристрій</th>
                                        {HOURS_OF_DAY.map((hour) => (
                                            <th key={hour} className="min-w-6 font-normal text-gray-500">
                                                {hour}
                                            </th>
                                        ))}
                                    </tr>
                                </thead>
                                <tbody>
                                    {report.zones.map((zone) => {
                                        const opened = openedZones.has(zone.id);
                                        return (
                                            <Fragment key={zone.id}>
                                                <tr>
                                                    <th scope="row" className="text-left font-medium text-gray-900">
                                                        <Button
                                                            variant="ghost"
                                                            size="sm"
                                                            aria-expanded={opened}
                                                            disabled={zone.devices.length === 0}
                                                            onClick={() => toggleZone(zone.id)}
                                                        >
                                                            {opened ? "▾" : "▸"} {zone.name}
                                                        </Button>
                                                    </th>
                                                    {zone.hours.map((slot) => (
                                                        <td
                                                            key={slot.hour}
                                                            title={`${zone.name}, ${hourLabel(slot.hour)}: зайнято ${slot.busyPlaces}, бронь ${slot.bookedPlaces}, вільно ${slot.freePlaces}, ремонт ${slot.maintenancePlaces}`}
                                                            className={`h-6 rounded-sm ${loadClass(slot.percent, zone.totalPlaces)}`}
                                                        />
                                                    ))}
                                                </tr>
                                                {opened &&
                                                    zone.devices.map((device) => (
                                                        <tr key={device.id}>
                                                            <th scope="row" className="pl-6 text-left font-normal text-gray-700">
                                                                {device.name}
                                                            </th>
                                                            {device.hours.map((slot) => (
                                                                <td
                                                                    key={slot.hour}
                                                                    title={`${device.name}, ${hourLabel(slot.hour)}: ${SCHEDULE_STATE_LABEL[slot.state]}${slot.userLabel ? ` · ${slot.userLabel}` : ""}`}
                                                                    className={`h-4 rounded-sm ${SCHEDULE_STATE_CLASS[slot.state]}`}
                                                                />
                                                            ))}
                                                        </tr>
                                                    ))}
                                            </Fragment>
                                        );
                                    })}
                                </tbody>
                            </table>
                        </div>
                    </div>
                )
            }
        </ChartCard>
    );
}
