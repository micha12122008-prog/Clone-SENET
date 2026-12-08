import { menuItemsUrl, menuItemUrl, orderStatusUrl, ordersUrl } from "../../config/api.config";
import { http } from "../api/http-client";
import { unwrap, type Envelope } from "../api/envelope";
import { asList, mapMenuItem, mapOrder, toCreateOrderBody } from "./bar.mappers";
import type {
    BarOrder,
    CreateMenuItemInput,
    CreateOrderInput,
    MenuItem,
    OrderStatus,
    UpdateMenuItemInput,
} from "./bar.types";

//Week 6: the bar. BLIND(W6): the week 6 backend does not exist yet, see the notes in bar.types.ts and api.config.ts.
//Mutations do not use the response body: after each of them the hooks reload the lists, so the screen always shows the server state.
export const BarService = {
    //BLIND(W6): the admin has to see unavailable positions too (to switch them back on). Assumed: GET returns all of them for ADMIN
    async listMenu(): Promise<MenuItem[]> {
        const data = unwrap(await http.get<Envelope<unknown>>(menuItemsUrl()));
        return asList(data).map(mapMenuItem);
    },

    async createMenuItem(input: CreateMenuItemInput): Promise<void> {
        await http.post(menuItemsUrl(), input);
    },

    //BLIND(W6): PATCH /store/products/:id does not exist yet
    async updateMenuItem(id: string, input: UpdateMenuItemInput): Promise<void> {
        await http.patch(menuItemUrl(id), input);
    },

    //BLIND(W6): DELETE /store/products/:id does not exist yet
    async deleteMenuItem(id: string): Promise<void> {
        await http.delete(menuItemUrl(id));
    },

    //The order queue of the bar (GET /store/orders is ADMIN-side in the skeleton)
    async listOrders(): Promise<BarOrder[]> {
        const data = unwrap(await http.get<Envelope<unknown>>(ordersUrl()));
        return asList(data).map(mapOrder);
    },

    //BLIND(W6): the order is created during an ACTIVE session; the place and the hall come from the session on the server.
    //Paying from the balance writes a charge to balance_ledger on the server (the admin only sees it in the balance journal).
    async createOrder(input: CreateOrderInput): Promise<void> {
        await http.post(ordersUrl(), toCreateOrderBody(input));
    },

    //BLIND(W6): body { status } is assumed (the skeleton PATCH takes no body and always answers DELIVERED)
    async setOrderStatus(id: string, status: OrderStatus): Promise<void> {
        await http.patch(orderStatusUrl(id), { status });
    },
};
