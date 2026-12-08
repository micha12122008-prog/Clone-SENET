import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { BarService } from "../../services/bar/bar.service";
import type { CreateMenuItemInput, CreateOrderInput, OrderStatus, UpdateMenuItemInput } from "../../services/bar/bar.types";
import { queryKeys } from "../queryKeys";

//The queue changes when clients order (the client app is another process), so it is re-requested by polling,
//the same way as the active sessions (the same API process, no WebSocket in admin).
const ORDERS_POLL_MS = 10_000;

//BLIND(W6): all the hooks below sit on endpoints that the week 5 backend does not have yet (see api.config.ts)
export function useMenu() {
    return useQuery({
        queryKey: queryKeys.menu.list(),
        queryFn: () => BarService.listMenu(),
    });
}

function useInvalidateMenu() {
    const queryClient = useQueryClient();
    return () => queryClient.invalidateQueries({ queryKey: queryKeys.menu.all });
}

export function useCreateMenuItem() {
    const invalidate = useInvalidateMenu();
    return useMutation({
        mutationFn: (input: CreateMenuItemInput) => BarService.createMenuItem(input),
        onSuccess: invalidate,
    });
}

export function useUpdateMenuItem() {
    const invalidate = useInvalidateMenu();
    return useMutation({
        mutationFn: ({ id, input }: { id: string; input: UpdateMenuItemInput }) => BarService.updateMenuItem(id, input),
        onSuccess: invalidate,
    });
}

export function useDeleteMenuItem() {
    const invalidate = useInvalidateMenu();
    return useMutation({
        mutationFn: (id: string) => BarService.deleteMenuItem(id),
        onSuccess: invalidate,
    });
}

export function useOrders() {
    return useQuery({
        queryKey: queryKeys.orders.list(),
        queryFn: () => BarService.listOrders(),
        refetchInterval: ORDERS_POLL_MS,
    });
}

//An order changes the queue and, when it is paid from the balance, the balance journal (the charge is written by the server)
function useInvalidateOrderDependants() {
    const queryClient = useQueryClient();
    return () =>
        Promise.all([
            queryClient.invalidateQueries({ queryKey: queryKeys.orders.all }),
            queryClient.invalidateQueries({ queryKey: queryKeys.balance.all }),
        ]);
}

export function useCreateOrder() {
    const invalidate = useInvalidateOrderDependants();
    return useMutation({
        mutationFn: (input: CreateOrderInput) => BarService.createOrder(input),
        onSuccess: invalidate,
    });
}

//Moves the order one step along new -> preparing -> issued
export function useSetOrderStatus() {
    const invalidate = useInvalidateOrderDependants();
    return useMutation({
        mutationFn: ({ id, status }: { id: string; status: OrderStatus }) => BarService.setOrderStatus(id, status),
        onSuccess: invalidate,
    });
}
