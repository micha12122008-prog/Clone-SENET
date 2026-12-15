import type { PaymentMethod } from "../sessions/sessions.types";
import type { BarOrder, CreateOrderInput, MenuBoard, MenuItem, OrderLine, OrderStatus } from "./bar.types";

//The single adapter between the store responses (StoreService.formatPrismaOrder / formatMenuItem) and the admin models.

type Raw = Record<string, unknown>;

const isRaw = (value: unknown): value is Raw => typeof value === "object" && value !== null;
const str = (value: unknown): string | null => (typeof value === "string" && value !== "" ? value : null);
//Prisma Decimal is serialized as a string, so both numbers and numeric strings are accepted
const num = (value: unknown): number => {
    const n = typeof value === "number" ? value : Number(value);
    return Number.isFinite(n) ? n : 0;
};

//A list comes either as a plain array (orders) or as an object { items } (menu)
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

export function mapMenuBoard(data: unknown): MenuBoard {
    const raw = isRaw(data) ? data : {};
    return {
        promo: str(raw.promo),
        categories: Array.isArray(raw.categories) ? raw.categories.filter((c): c is string => typeof c === "string") : [],
        items: asList(data).map(mapMenuItem),
    };
}

const ORDER_STATUSES: readonly OrderStatus[] = ["new", "preparing", "issued"];

//The ТЗ enum is lower-case: new / preparing / issued
export function normalizeOrderStatus(value: unknown): OrderStatus {
    const key = typeof value === "string" ? value.toLowerCase() : "";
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

//The request body of POST /store/orders (CreateOrderDto): the backend reads the payment from `paymentType` (`paymentMethod` is its alias)
export function toCreateOrderBody(input: CreateOrderInput) {
    return {
        sessionId: input.sessionId,
        paymentType: input.paymentMethod,
        items: input.items.map((item) => ({ menuItemId: item.menuItemId, quantity: item.quantity })),
    };
}
