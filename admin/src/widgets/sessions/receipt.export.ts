import type { SessionReceipt } from "../../services/sessions/sessions.types";
import { PAYMENT_METHOD_LABEL, formatDateTime } from "./sessions.labels";

//There is no fiscal printer: the receipt is printed by the browser and exported to CSV
const NON_FISCAL_NOTE = "Нефіскальний чек";
const IFRAME_ID = "receipt-print-frame";

const money = (value: number): string => `${value.toFixed(2).replace(".", ",")} ₴`;

//Header rows of the receipt: one source for the screen, the print and the CSV
export function receiptMeta(receipt: SessionReceipt): [label: string, value: string][] {
    const rows: [string, string][] = [
        ["Чек №", receipt.receiptNumber],
        ["Клуб", receipt.clubName],
        ["Адреса", receipt.clubAddress],
        ["Дата", formatDateTime(receipt.issuedAt)],
        ["Клієнт", receipt.clientUsername],
        ["Місце", [receipt.zoneName, receipt.stationName].filter(Boolean).join(", ")],
        ["Тариф", receipt.tariffName],
        ["Початок", formatDateTime(receipt.startTime)],
        ["Кінець", formatDateTime(receipt.actualEndTime)],
        ["Активний час", `${receipt.activeDurationMinutes} хв`],
    ];
    if (receipt.pausedDurationMinutes > 0) rows.push(["Пауза", `${receipt.pausedDurationMinutes} хв`]);
    rows.push(["Спосіб оплати", PAYMENT_METHOD_LABEL[receipt.paymentMethod] ?? receipt.paymentMethodLabel]);
    return rows;
}

export interface ReceiptAmount {
    label: string;
    amount: number;
    isTotal?: boolean;
}

//Amounts of the receipt: the prepayment of the booking is already paid, so only `amountCharged` is taken from the client at the end
export function receiptAmounts(receipt: SessionReceipt): ReceiptAmount[] {
    const rows: ReceiptAmount[] = [{ label: "Вартість сесії", amount: receipt.totalCost }];
    if (receipt.prepaidAmount > 0) rows.push({ label: "Передоплата броні", amount: -receipt.prepaidAmount });
    rows.push({ label: "Списано", amount: receipt.amountCharged, isTotal: true });
    return rows;
}

export const formatReceiptAmount = (amount: number): string => (amount < 0 ? `−${money(-amount)}` : money(amount));

const escapeHtml = (value: string): string =>
    value.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;").replace(/'/g, "&#39;");

function receiptHtml(receipt: SessionReceipt): string {
    const meta = receiptMeta(receipt)
        .map(([label, value]) => `<tr><td>${escapeHtml(label)}</td><td class="r">${escapeHtml(value)}</td></tr>`)
        .join("");
    const amounts = receiptAmounts(receipt)
        .map(
            (row) =>
                `<tr class="${row.isTotal ? "sum" : ""}"><td>${escapeHtml(row.label)}</td><td class="r">${escapeHtml(formatReceiptAmount(row.amount))}</td></tr>`,
        )
        .join("");

    return `<!doctype html>
<html lang="uk"><head><meta charset="utf-8"><title>Чек ${escapeHtml(receipt.receiptNumber)}</title>
<style>
@page { size: 80mm auto; margin: 4mm; }
body { font: 12px/1.4 monospace; color: #000; margin: 0; }
h1 { font-size: 14px; text-align: center; margin: 0 0 8px; }
table { width: 100%; border-collapse: collapse; margin-bottom: 8px; }
td { padding: 2px 0; vertical-align: top; }
.r { text-align: right; }
.sum td { border-top: 1px dashed #000; padding-top: 4px; font-weight: bold; font-size: 14px; }
.note { text-align: center; margin-top: 8px; }
</style></head><body>
<h1>${escapeHtml(receipt.clubName)}</h1>
<table>${meta}</table>
<table>${amounts}</table>
<p class="note">${NON_FISCAL_NOTE}</p>
</body></html>`;
}

//Print from the browser: the receipt is put into a hidden iframe, so the admin panel itself is not printed
export function printReceipt(receipt: SessionReceipt): void {
    document.getElementById(IFRAME_ID)?.remove();

    const iframe = document.createElement("iframe");
    iframe.id = IFRAME_ID;
    iframe.setAttribute("aria-hidden", "true");
    iframe.style.cssText = "position:fixed;right:0;bottom:0;width:0;height:0;border:0;";
    document.body.appendChild(iframe);

    const frameWindow = iframe.contentWindow;
    const frameDocument = iframe.contentDocument;
    if (!frameWindow || !frameDocument) {
        iframe.remove();
        return;
    }

    frameDocument.open();
    frameDocument.write(receiptHtml(receipt));
    frameDocument.close();

    frameWindow.addEventListener("afterprint", () => iframe.remove());
    window.setTimeout(() => {
        frameWindow.focus();
        frameWindow.print();
    }, 0);
}

const CSV_SEPARATOR = ";";//a semicolon and a decimal comma: the file opens correctly in Excel with the Ukrainian locale
const csvMoney = (value: number): string => value.toFixed(2).replace(".", ",");

//A text cell that starts with = + - @ would be executed as a formula by Excel, so it is marked as text
function csvText(value: string): string {
    const safe = /^[=+\-@\t\r]/.test(value) ? `'${value}` : value;
    return /[";\n\r]/.test(safe) ? `"${safe.replace(/"/g, '""')}"` : safe;
}

export function receiptToCsv(receipt: SessionReceipt): string {
    const row = (...cells: string[]) => cells.join(CSV_SEPARATOR);
    const rows = [
        row("Поле", "Значення"),
        ...receiptMeta(receipt).map(([label, value]) => row(csvText(label), csvText(value))),
        "",
        row("Показник", "Сума, грн"),
        ...receiptAmounts(receipt).map((item) => row(csvText(item.label), csvMoney(item.amount))),
    ];
    return rows.join("\r\n");
}

//The same file as GET /payments/receipt/:sessionId/csv gives, but built from the already loaded receipt, so no second request is needed
export function downloadReceiptCsv(receipt: SessionReceipt): void {
    const blob = new Blob(["\uFEFF" + receiptToCsv(receipt)], { type: "text/csv;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = `receipt-${receipt.receiptNumber.replace(/[^\w-]/g, "_")}.csv`;
    document.body.appendChild(link);
    link.click();
    link.remove();
    URL.revokeObjectURL(url);
}
