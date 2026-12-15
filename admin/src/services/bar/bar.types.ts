//Week 6 (admin part: bar menu and the order queue). Contract: backend/src/modules/store (StoreController, store.dto.ts)

import type { PaymentMethod } from "../sessions/sessions.types";

//The 7 categories of the ТЗ. The backend stores and validates them by the Ukrainian name (store.dto.ts MENU_CATEGORIES)
export const MENU_CATEGORIES = ["Кава", "Енергетики", "Газовані напої", "Чай", "Снеки", "Фастфуд", "Десерти"] as const;

export type MenuCategory = (typeof MENU_CATEGORIES)[number];

export interface MenuItem {
    id: string;
    name: string;
    category: string;//kept as string: a legacy value in an old database must still be displayed
    description: string | null;
    price: number;
    isAvailable: boolean;
}

//GET /store/menu: the static promo line and the category list come from the server
export interface MenuBoard {
    promo: string | null;
    categories: string[];
    items: MenuItem[];
}

//POST /store/menu
export interface CreateMenuItemInput {
    name: string;
    category: MenuCategory;
    description?: string;
    price: number;
    isAvailable?: boolean;
}

//PATCH /store/menu/:id
export type UpdateMenuItemInput = Partial<CreateMenuItemInput>;

//DELETE /store/menu/:id: a position that is already in the order history is not deleted, it is hidden (isAvailable = false)
export interface DeleteMenuItemResult {
    deleted: boolean;
    deactivated: boolean;
    message: string | null;
}

//One enum for the client and the admin (ТЗ): new -> preparing -> issued
export type OrderStatus = "new" | "preparing" | "issued";

export interface OrderLine {
    id: string;
    name: string;
    quantity: number;
    unitPrice: number;
    subtotal: number;
}

//The normalized order of the queue (see mapOrder)
export interface BarOrder {
    id: string;
    status: OrderStatus;
    totalAmount: number;
    paymentMethod: PaymentMethod | null;//BALANCE — from the balance, CASH / CARD — on the spot
    sessionId: string | null;
    placeLabel: string;//the place and the hall are taken by the server from the session
    zoneName: string | null;
    username: string;
    items: OrderLine[];
    createdAt: string;
}

//POST /store/orders. The place and the hall are NOT sent: the server takes them from the session.
//For ADMIN `sessionId` selects the active session; the order is rejected if the session is not active.
export interface CreateOrderInput {
    sessionId: string;
    paymentMethod: PaymentMethod;
    items: { menuItemId: string; quantity: number }[];
}
