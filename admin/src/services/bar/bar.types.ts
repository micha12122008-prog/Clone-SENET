//Week 6 (admin part: bar menu and the order queue)
//
//BLIND(W6): the week 6 backend is not available yet. Every shape below is assumed from the week 6 ТЗ, the Prisma models
//(MenuItem, Order, OrderItem) and the conventions of the week 5 modules. Raw responses are normalized in bar.mappers.ts,
//so when the real backend arrives only that file, bar.service.ts and api.config.ts have to be adapted (grep "BLIND(W6)").

import type { PaymentMethod } from "../sessions/sessions.types";

//Menu categories from the ТЗ: coffee, energy drinks, sodas, tea, snacks, fast food, desserts.
//BLIND(W6): the codes are assumed (Prisma `MenuItem.category` is a free String; the skeleton used DRINKS / SNACKS / MERCH / SERVICES).
export type MenuCategory = "COFFEE" | "ENERGY" | "SODA" | "TEA" | "SNACKS" | "FAST_FOOD" | "DESSERTS";

export interface MenuItem {
    id: string;
    name: string;
    category: string;//kept as string: an unknown code from the server must still be displayed
    description: string | null;
    price: number;
    isAvailable: boolean;
}

//POST /store/products (BLIND(W6): the skeleton DTO also asks for `stockQuantity`, the week 6 ТЗ has no stock)
export interface CreateMenuItemInput {
    name: string;
    category: string;
    description?: string;
    price: number;
    isAvailable?: boolean;
}

//PATCH /store/products/:id (BLIND(W6): endpoint does not exist yet)
export type UpdateMenuItemInput = Partial<CreateMenuItemInput>;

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

//POST /store/orders. The place and the hall are NOT sent: the server takes them from the session (ТЗ, Максим).
//BLIND(W6): field names (sessionId, paymentMethod, items[].menuItemId) are assumed; see toCreateOrderBody in bar.mappers.ts
export interface CreateOrderInput {
    sessionId: string;
    paymentMethod: PaymentMethod;
    items: { menuItemId: string; quantity: number }[];
}
