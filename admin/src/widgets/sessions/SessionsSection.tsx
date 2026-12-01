import { useCallback, useState } from "react";
import { Select } from "../../ui";
import { useZones } from "../../hooks/zones/zones.hooks";
import { ActiveSessionsPanel } from "./ActiveSessionsPanel";
import { FinishedSessionsPanel } from "./FinishedSessionsPanel";
import { ReceiptModal } from "./ReceiptModal";
import { StartFromBookingPanel } from "./StartFromBookingPanel";

//The "Sessions" tab of the zones screen: start from a booking, pause, add time, relocate, stop and the receipt
export function SessionsSection() {
    const [zoneId, setZoneId] = useState("");
    //The receipt state lives here: the stopped session disappears from the active list, but its receipt must stay open
    const [receiptId, setReceiptId] = useState<string | null>(null);

    const zonesQuery = useZones();
    const closeReceipt = useCallback(() => setReceiptId(null), []);

    return (
        <section className="flex flex-col gap-8">
            <div className="max-w-xs">
                <Select aria-label="Фільтр за зоною" value={zoneId} onChange={(e) => setZoneId(e.target.value)}>
                    <option value="">Усі зони</option>
                    {(zonesQuery.data ?? []).map((zone) => (
                        <option key={zone.id} value={zone.id}>
                            {zone.name}
                        </option>
                    ))}
                </Select>
            </div>

            <ActiveSessionsPanel zoneId={zoneId} onOpenReceipt={setReceiptId} />
            <StartFromBookingPanel zoneId={zoneId} />
            <FinishedSessionsPanel onOpenReceipt={setReceiptId} />

            {receiptId && <ReceiptModal sessionId={receiptId} onClose={closeReceipt} />}
        </section>
    );
}
