import { useState } from "react";
import { Button, Input, Modal, Select } from "../../ui";
import { useCreateOrder, useMenu } from "../../hooks/bar/bar.hooks";
import { useActiveSessions } from "../../hooks/sessions/sessions.hooks";
import type { PaymentMethod } from "../../services/sessions/sessions.types";
import { hasClient, sessionClientLabel } from "../sessions/sessions.labels";
import { ActionError } from "../zones/SectionHeader";
import { ORDER_PAYMENT_LABEL, ORDER_PAYMENT_OPTIONS, errorText, formatUah, menuCategoryLabel } from "./bar.labels";

const FORM_ID = "order-create-form";
const MAX_QUANTITY = 20;

//An order made by the admin on the floor. The ТЗ: an order is created only during an ACTIVE session,
//the place and the hall are taken from that session (here they are only shown; the server fills them in).
//POST /store/orders: with the paid-from-balance method the server charges the client and writes balance_ledger
export function OrderCreateModal({ onClose }: { onClose: () => void }) {
    const [sessionId, setSessionId] = useState("");
    const [method, setMethod] = useState<PaymentMethod>("CASH");
    const [quantities, setQuantities] = useState<Record<string, number>>({});
    const [fieldError, setFieldError] = useState<string | undefined>();

    const sessionsQuery = useActiveSessions();
    const menuQuery = useMenu();
    const create = useCreateOrder();

    const sessions = sessionsQuery.data ?? [];
    const session = sessions.find((s) => s.id === sessionId);
    const menu = (menuQuery.data?.items ?? []).filter((item) => item.isAvailable);

    //A guest session has no balance, so "from the balance" falls back to "on the spot"
    const balanceUnavailable = session !== undefined && !hasClient(session);
    const effectiveMethod: PaymentMethod = method === "BALANCE" && balanceUnavailable ? "CASH" : method;

    const total = menu.reduce((sum, item) => sum + item.price * (quantities[item.id] ?? 0), 0);

    const setQuantity = (id: string, raw: string) => {
        const value = Math.max(0, Math.min(MAX_QUANTITY, Math.floor(Number(raw) || 0)));
        setQuantities((prev) => ({ ...prev, [id]: value }));
        if (fieldError) setFieldError(undefined);
    };

    const handleSubmit = async () => {
        const items = menu
            .filter((item) => (quantities[item.id] ?? 0) > 0)
            .map((item) => ({ menuItemId: item.id, quantity: quantities[item.id] }));

        if (!session) {
            setFieldError("Оберіть активну сесію");
            return;
        }
        if (items.length === 0) {
            setFieldError("Додайте хоча б одну позицію");
            return;
        }

        try {
            await create.mutateAsync({ sessionId: session.id, paymentMethod: effectiveMethod, items });
            onClose();
        } catch {
            //create.error shows an error
        }
    };

    return (
        <Modal
            open
            onClose={onClose}
            title="Нове замовлення"
            footer={
                <>
                    <Button variant="secondary" onClick={onClose}>
                        Скасувати
                    </Button>
                    <Button type="submit" form={FORM_ID} loading={create.isPending} disabled={sessions.length === 0}>
                        Створити
                    </Button>
                </>
            }
        >
            <form
                id={FORM_ID}
                noValidate
                className="flex flex-col gap-4"
                onSubmit={(e) => {
                    e.preventDefault();
                    void handleSubmit();
                }}
            >
                <ActionError message={create.isError ? errorText(create.error) : null} />

                {sessionsQuery.data && sessions.length === 0 ? (
                    <p className="rounded-lg bg-yellow-50 px-3 py-2 text-sm text-yellow-800">
                        Активних сесій немає: замовлення створюється лише під час активної сесії.
                    </p>
                ) : (
                    <Select
                        label="Активна сесія"
                        value={sessionId}
                        error={fieldError === "Оберіть активну сесію" ? fieldError : undefined}
                        hint={session ? `Місце: ${session.computerName}, зал: ${session.zoneName} — підставляється із сесії` : undefined}
                        onChange={(e) => {
                            setSessionId(e.target.value);
                            if (fieldError) setFieldError(undefined);
                        }}
                    >
                        <option value="">Оберіть сесію</option>
                        {sessions.map((s) => (
                            <option key={s.id} value={s.id}>
                                {s.computerName} · {s.zoneName} · {sessionClientLabel(s)}
                            </option>
                        ))}
                    </Select>
                )}

                <Select
                    label="Оплата"
                    value={effectiveMethod}
                    hint={balanceUnavailable ? "Гостьова сесія: списання з балансу недоступне" : undefined}
                    onChange={(e) => setMethod(e.target.value as PaymentMethod)}
                >
                    {ORDER_PAYMENT_OPTIONS.map((value) => (
                        <option key={value} value={value} disabled={value === "BALANCE" && balanceUnavailable}>
                            {ORDER_PAYMENT_LABEL[value]}
                        </option>
                    ))}
                </Select>

                <fieldset className="flex flex-col gap-2">
                    <legend className="text-sm font-medium text-gray-700">Позиції</legend>
                    {menuQuery.data && menu.length === 0 && (
                        <p className="text-sm text-gray-500">У меню немає доступних позицій.</p>
                    )}
                    {menu.map((item) => (
                        <div key={item.id} className="flex items-center justify-between gap-3 text-sm">
                            <span className="flex flex-col">
                                <span className="text-gray-900">{item.name}</span>
                                <span className="text-xs text-gray-500">
                                    {menuCategoryLabel(item.category)} · {formatUah(item.price)}
                                </span>
                            </span>
                            <div className="w-20">
                                <Input
                                    type="number"
                                    inputMode="numeric"
                                    min={0}
                                    max={MAX_QUANTITY}
                                    aria-label={`Кількість: ${item.name}`}
                                    value={quantities[item.id] ?? 0}
                                    onChange={(e) => setQuantity(item.id, e.target.value)}
                                />
                            </div>
                        </div>
                    ))}
                    {fieldError === "Додайте хоча б одну позицію" && <p className="text-xs text-red-600">{fieldError}</p>}
                </fieldset>

                <p className="text-sm text-gray-700">
                    Орієнтовна сума: <strong>{formatUah(total)}</strong> (остаточну суму рахує сервер)
                </p>
            </form>
        </Modal>
    );
}
