import { menuItemUrl, menuUrl, orderStatusUrl, ordersUrl } from "../../config/api.config";
import { http } from "../api/http-client";
import { unwrap, type Envelope } from "../api/envelope";
import { asList, mapMenuBoard, mapOrder, toCreateOrderBody } from "./bar.mappers";
import type {
    BarOrder,
    CreateMenuItemInput,
    CreateOrderInput,
    DeleteMenuItemResult,
    MenuBoard,
    OrderStatus,
    UpdateMenuItemInput,
} from "./bar.types";

//Week 6: the bar (backend: StoreController). Mutations that do not need the response body return void:
//after each of them the hooks reload the lists, so the screen always shows the server state.
export const BarService = {
    //All the positions (also the unavailable ones) + the static promo line and the category list
    async getMenu(): Promise<MenuBoard> {
        return mapMenuBoard(unwrap(await http.get<Envelope<unknown>>(menuUrl())));
    },

    async createMenuItem(input: CreateMenuItemInput): Promise<void> {
        await http.post(menuUrl(), input);
    },

    async updateMenuItem(id: string, input: UpdateMenuItemInput): Promise<void> {
        await http.patch(menuItemUrl(id), input);
    },

    //A position that is already in the order history is hidden instead of deleted (deactivated: true)
    async deleteMenuItem(id: string): Promise<DeleteMenuItemResult> {
        const data = unwrap(await http.delete<Envelope<Partial<DeleteMenuItemResult>>>(menuItemUrl(id)));
        return {
            deleted: data.deleted === true,
            deactivated: data.deactivated === true,
            message: typeof data.message === "string" ? data.message : null,
        };
    },

    //The order queue of the bar (ADMIN)
    async listOrders(): Promise<BarOrder[]> {
        const data = unwrap(await http.get<Envelope<unknown>>(ordersUrl()));
        return asList(data).map(mapOrder);
    },

    //The order is created during an ACTIVE session; the place and the hall come from the session on the server.
    //Paying from the balance writes a charge to balance_ledger on the server (the admin sees it in the balance journal).
    async createOrder(input: CreateOrderInput): Promise<void> {
        await http.post(ordersUrl(), toCreateOrderBody(input));
    },

    async setOrderStatus(id: string, status: OrderStatus): Promise<void> {
        await http.patch(orderStatusUrl(id), { status });
    },
};
