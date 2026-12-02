import { Button, Modal, QueryState } from "../../ui";
import { useSessionReceipt } from "../../hooks/sessions/sessions.hooks";
import type { SessionReceipt } from "../../services/sessions/sessions.types";
import { downloadReceiptCsv, formatReceiptAmount, printReceipt, receiptAmounts, receiptMeta } from "./receipt.export";

function ReceiptView({ receipt }: { receipt: SessionReceipt }) {
    return (
        <article className="flex flex-col gap-4 text-sm">
            <dl>
                {receiptMeta(receipt).map(([label, value]) => (
                    <div key={label} className="flex justify-between gap-4 border-b border-gray-100 py-2 last:border-b-0">
                        <dt className="text-gray-500">{label}</dt>
                        <dd className="text-right text-gray-900">{value}</dd>
                    </div>
                ))}
            </dl>

            <dl className="border-t border-gray-200 pt-3">
                {receiptAmounts(receipt).map((row) => (
                    <div
                        key={row.label}
                        className={`flex justify-between gap-4 py-1 ${row.isTotal ? "text-base font-semibold text-gray-900" : "text-gray-700"}`}
                    >
                        <dt>{row.label}</dt>
                        <dd>{formatReceiptAmount(row.amount)}</dd>
                    </div>
                ))}
            </dl>
            <p className="text-xs text-gray-500">Нефіскальний чек: фіскального принтера немає.</p>
        </article>
    );
}

//Receipt of a finished session: print from the browser and CSV
export function ReceiptModal({ sessionId, onClose }: { sessionId: string; onClose: () => void }) {
    const query = useSessionReceipt(sessionId);
    const receipt = query.data;

    return (
        <Modal
            open
            onClose={onClose}
            title="Чек"
            footer={
                <>
                    <Button variant="secondary" onClick={onClose}>
                        Закрити
                    </Button>
                    <Button variant="secondary" disabled={!receipt} onClick={() => receipt && downloadReceiptCsv(receipt)}>
                        CSV
                    </Button>
                    <Button disabled={!receipt} onClick={() => receipt && printReceipt(receipt)}>
                        Друк
                    </Button>
                </>
            }
        >
            <QueryState query={query}>{(data) => <ReceiptView receipt={data} />}</QueryState>
        </Modal>
    );
}
