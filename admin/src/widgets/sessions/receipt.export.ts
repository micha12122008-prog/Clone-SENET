import type { ReceiptLine, SessionReceipt } from "../../services/sessions/sessions.types";
import { PAYMENT_METHOD_LABEL, formatDateTime, formatUah } from "./sessions.labels";

//There is no fiscal printer: the receipt is printed by the browser and exported to CSV
const FALLBACK_CLUB_NAME = "Obsidian PC CLUB";
const NON_FISCAL_NOTE = "Нефіскальний чек";
const IFRAME_ID = "receipt-print-frame";

export const receiptNumberOf = (receipt: SessionReceipt): string =>
    receipt.receiptNumber ?? receipt.sessionId.slice(0, 8).toUpperCase();

//[BLIND-W5] Without `lines` in the response the receipt has one line: tariff + duration = total
export function receiptLines(receipt: SessionReceipt): ReceiptLine[] {
    if (receipt.lines && receipt.lines.length > 0) return receipt.lines;
    return [
        {
            title: `${receipt.tariffName ?? "Ігрова сесія"}, ${receipt.durationMinutes} хв`,
            quantity: 1,
            amount: receipt.totalCost,
        },
    ];
}

//Header rows of the receipt: one source for the screen, the print and the CSV
export function receiptMeta(receipt: SessionReceipt): [label: string, value: string][] {
    const rows: [string, string][] = [
        ["Чек №", receiptNumberOf(receipt)],
        ["Клуб", receipt.clubName ?? FALLBACK_CLUB_NAME],
        ["Дата", formatDateTime(receipt.issuedAt ?? receipt.endTime)],
        ["Клієнт", receipt.clientName || "Гість"],
        ["Місце", [receipt.zoneName, receipt.computerName].filter(Boolean).join(", ")],
        ["Початок", formatDateTime(receipt.startTime)],
        ["Кінець", formatDateTime(receipt.endTime)],
        ["Тривалість", `${receipt.durationMinutes} хв`],
    ];
    if (receipt.pausedMinutes) rows.push(["Пауза", `${receipt.pausedMinutes} хв`]);
    rows.push(["Спосіб оплати", PAYMENT_METHOD_LABEL[receipt.paymentMethod] ?? receipt.paymentMethod]);
    return rows;
}

const escapeHtml = (value: string): string =>
    value.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;").replace(/'/g, "&#39;");

function receiptHtml(receipt: SessionReceipt): string {
    const meta = receiptMeta(receipt)
        .map(([label, value]) => `<tr><td>${escapeHtml(label)}</td><td class="r">${escapeHtml(value)}</td></tr>`)
        .join("");
    const lines = receiptLines(receipt)
        .map(
            (line) =>
                `<tr><td>${escapeHtml(line.title)}</td><td class="r">${line.quantity}</td><td class="r">${escapeHtml(formatUah(line.amount))}</td></tr>`,
        )
        .join("");

    return `<!doctype html>
<html lang="uk"><head><meta charset="utf-8"><title>Чек ${escapeHtml(receiptNumberOf(receipt))}</title>
<style>
@page { size: 80mm auto; margin: 4mm; }
body { font: 12px/1.4 monospace; color: #000; margin: 0; }
h1 { font-size: 14px; text-align: center; margin: 0 0 8px; }
table { width: 100%; border-collapse: collapse; margin-bottom: 8px; }
td { padding: 2px 0; vertical-align: top; }
.r { text-align: right; }
.sum { border-top: 1px dashed #000; padding-top: 4px; font-weight: bold; font-size: 14px; }
.note { text-align: center; margin-top: 8px; }
</style></head><body>
<h1>${escapeHtml(receipt.clubName ?? FALLBACK_CLUB_NAME)}</h1>
<table>${meta}</table>
<table><tr><td>Позиція</td><td class="r">К-сть</td><td class="r">Сума</td></tr>${lines}</table>
<table><tr><td class="sum">Разом</td><td class="sum r">${escapeHtml(formatUah(receipt.totalCost))}</td></tr></table>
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
const money = (value: number): string => value.toFixed(2).replace(".", ",");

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
        row("Позиція", "Кількість", "Сума, грн"),
        ...receiptLines(receipt).map((line) => row(csvText(line.title), String(line.quantity), money(line.amount))),
        row("Разом", "", money(receipt.totalCost)),
    ];
    return rows.join("\r\n");
}

export function downloadReceiptCsv(receipt: SessionReceipt): void {
    const blob = new Blob(["\uFEFF" + receiptToCsv(receipt)], { type: "text/csv;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = `receipt-${receiptNumberOf(receipt).replace(/[^\w-]/g, "_")}.csv`;
    document.body.appendChild(link);
    link.click();
    link.remove();
    URL.revokeObjectURL(url);
}
