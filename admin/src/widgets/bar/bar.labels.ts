import type { BadgeTone } from "../../ui";
import type { BarOrder, MenuCategory, OrderStatus } from "../../services/bar/bar.types";
import type { PaymentMethod } from "../../services/sessions/sessions.types";
export { errorText, formatDateTime, formatUah } from "../zones/zones.labels";//Formatters and errorText are already in the zones — no need to duplicate

//Categories from the week 6 ТЗ. BLIND(W6): the codes are assumed, see MenuCategory
export const MENU_CATEGORY_LABEL: Record<MenuCategory, string> = {
    COFFEE: "Кава",
    ENERGY: "Енергетики",
    SODA: "Газовані напої",
    TEA: "Чай",
    SNACKS: "Снеки",
    FAST_FOOD: "Фастфуд",
    DESSERTS: "Десерти",
};

export const MENU_CATEGORIES = Object.keys(MENU_CATEGORY_LABEL) as MenuCategory[];

export const isKnownCategory = (code: string): code is MenuCategory => code in MENU_CATEGORY_LABEL;

//An unknown code from the server is shown as is
export const menuCategoryLabel = (code: string): string => (isKnownCategory(code) ? MENU_CATEGORY_LABEL[code] : code || "—");

//The separate «Димочок» position of the ТЗ: an ordinary menu item, no referral logic
export const SMOKE_ITEM_NAME = "Димочок";
export const isSmokeItem = (name: string): boolean => name.trim().toLowerCase() === SMOKE_ITEM_NAME.toLowerCase();

//The one static promo line of the ТЗ (no mechanics behind it). The ТЗ does not give the text — change it here.
export const BAR_PROMO_LINE = "Акція: умови уточнюйте в адміністратора.";

//Same statuses as in the API: new, preparing, issued
export const ORDER_STATUSES: OrderStatus[] = ["new", "preparing", "issued"];

export const ORDER_STATUS_LABEL: Record<OrderStatus, string> = {
    new: "Нове",
    preparing: "Готується",
    issued: "Видано",
};

export const ORDER_STATUS_TONE: Record<OrderStatus, BadgeTone> = {
    new: "info",
    preparing: "warning",
    issued: "success",
};

//The order goes forward only: new -> preparing -> issued
export const ORDER_STATUS_NEXT: Record<OrderStatus, OrderStatus | null> = {
    new: "preparing",
    preparing: "issued",
    issued: null,
};

//The caption of the button that moves the order to the next status
export const ORDER_ADVANCE_LABEL: Record<OrderStatus, string> = {
    new: "Почати готувати",
    preparing: "Видати",
    issued: "",
};

//Payment of an order (ТЗ): from the balance or on the spot. CARD can only come from the server (a mark, no acquiring)
export const ORDER_PAYMENT_LABEL: Record<PaymentMethod, string> = {
    BALANCE: "З балансу",
    CASH: "На місці",
    CARD: "На місці (картка)",
};

//What the admin can choose when creating an order. BLIND(W6): "on the spot" is sent as CASH
export const ORDER_PAYMENT_OPTIONS: PaymentMethod[] = ["BALANCE", "CASH"];

const STATUS_RANK: Record<OrderStatus, number> = { new: 0, preparing: 1, issued: 2 };

//The queue: new first, then preparing (the oldest on top — it waits longest), the issued ones go last (the newest on top)
export function compareOrders(a: BarOrder, b: BarOrder): number {
    const byStatus = STATUS_RANK[a.status] - STATUS_RANK[b.status];
    if (byStatus !== 0) return byStatus;
    return a.status === "issued" ? b.createdAt.localeCompare(a.createdAt) : a.createdAt.localeCompare(b.createdAt);
}

//"Кава × 2, Чай × 1"
export const orderItemsSummary = (order: BarOrder): string =>
    order.items.length > 0 ? order.items.map((line) => `${line.name} × ${line.quantity}`).join(", ") : "—";
