import type { PaymentMethod } from "../sessions/sessions.types";
import type { BarOrder, CreateOrderInput, MenuItem, OrderLine, OrderStatus } from "./bar.types";

//BLIND(W6): this file is the single adapter between the (still unknown) week 6 backend responses and the admin models.
//It is deliberately tolerant: the week 1 skeleton returns { orderId, computerName, username, items[{ name, quantity, price }], status: "NEW" },
//the Prisma models suggest { id, placeNumber, paymentType, items[{ menuItemId, unitPrice, subtotal }] }.
//When the real backend is delivered, check the real Swagger shape and simplify these functions.

type Raw = Record<string, unknown>;

const isRaw = (value: unknown): value is Raw => typeof value === "object" && value !== null;
const str = (value: unknown): string | null => (typeof value === "string" && value !== "" ? value : null);
//Prisma Decimal is serialized as a string, so both numbers and numeric strings are accepted
const num = (value: unknown): number => {
    const n = typeof value === "number" ? value : Number(value);
    return Number.isFinite(n) ? n : 0;
};

//A list comes either as a plain array (skeleton, sessions) or as a page { items }
export function asList(data: unknown): Raw[] {
    const list = Array.isArray(data) ? data : isRaw(data) && Array.isArray(data.items) ? data.items : [];
    return list.filter(isRaw);
}

export function mapMenuItem(raw: Raw): MenuItem {
    return {
        id: str(raw.id) ?? "",
        name: str(raw.name) ?? "—",
        category: str(raw.category) ?? "",
        description: str(raw.description),
        price: num(raw.price),
        isAvailable: raw.isAvailable !== false,
    };
}

const ORDER_STATUSES: readonly OrderStatus[] = ["new", "preparing", "issued"];

//BLIND(W6): the skeleton sends upper-case NEW / PREPARING / DELIVERED; the ТЗ enum is lower-case new / preparing / issued.
//DELIVERED is the skeleton's name for the last step, so it is treated as `issued`.
export function normalizeOrderStatus(value: unknown): OrderStatus {
    const key = typeof value === "string" ? value.toLowerCase() : "";
    if (key === "delivered") return "issued";
    return ORDER_STATUSES.find((status) => status === key) ?? "new";
}

function normalizePayment(value: unknown): PaymentMethod | null {
    const key = typeof value === "string" ? value.toUpperCase() : "";
    return key === "BALANCE" || key === "CASH" || key === "CARD" ? key : null;
}

function mapOrderLine(raw: Raw, index: number): OrderLine {
    const menuItem = isRaw(raw.menuItem) ? raw.menuItem : null;
    const name = str(raw.name) ?? str(raw.menuItemName) ?? str(menuItem?.name) ?? "—";
    const quantity = num(raw.quantity);
    const unitPrice = num(raw.unitPrice ?? raw.price);

    return {
        id: str(raw.id) ?? str(raw.menuItemId) ?? str(raw.productId) ?? `${name}-${index}`,
        name,
        quantity,
        unitPrice,
        subtotal: raw.subtotal !== undefined ? num(raw.subtotal) : unitPrice * quantity,
    };
}

export function mapOrder(raw: Raw): BarOrder {
    const placeNumber = raw.placeNumber;

    return {
        id: str(raw.id) ?? str(raw.orderId) ?? "",
        status: normalizeOrderStatus(raw.status),
        totalAmount: num(raw.totalAmount),
        paymentMethod: normalizePayment(raw.paymentMethod ?? raw.paymentType),
        sessionId: str(raw.sessionId),
        placeLabel:
            str(raw.computerName) ??
            str(raw.placeName) ??
            (typeof placeNumber === "number" || typeof placeNumber === "string" ? `Місце ${placeNumber}` : "—"),
        zoneName: str(raw.zoneName) ?? str(raw.hallName),
        username: str(raw.username) ?? str(raw.clientName) ?? "Гість",
        items: asList(raw.items).map(mapOrderLine),
        createdAt: str(raw.createdAt) ?? "",
    };
}

//BLIND(W6): the request body of POST /store/orders. The skeleton DTO is { computerId?, items[{ productId, quantity }] };
//the week 6 ТЗ says the place and the hall come from the session, so `sessionId` is sent instead of `computerId`.
//If the real DTO names the fields differently (paymentType, productId, ...), change only this function.
export function toCreateOrderBody(input: CreateOrderInput) {
    return {
        sessionId: input.sessionId,
        paymentMethod: input.paymentMethod,
        items: input.items.map((item) => ({ menuItemId: item.menuItemId, quantity: item.quantity })),
    };
}
