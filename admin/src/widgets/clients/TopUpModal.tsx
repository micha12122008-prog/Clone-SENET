import { useState } from "react";
import { Button, Input, Modal } from "../../ui";
import { useAdminTopUp } from "../../hooks/balance/balance.hooks";
import type { AdminTopUpResult } from "../../services/balance/balance.types";
import type { ClientProfile } from "../../services/clients/clients.types";
import { ActionError } from "../zones/SectionHeader";
import { MIN_TOP_UP_AMOUNT, TOP_UP_PRESETS, errorText, formatUah } from "./clients.labels";

interface TopUpModalProps {
    client: ClientProfile;
    onClose: () => void;
    onDone: (result: AdminTopUpResult) => void;
}

const FORM_ID = "client-top-up-form";

//Cash top-up from the club desk (POST /payments/admin-top-up). It goes to the same balance_ledger as the client's training top-up,
//so the operation is visible in the «Журнал балансу» of the bar screen too (isCashAdmin = true).
export function TopUpModal({ client, onClose, onDone }: TopUpModalProps) {
    const [amount, setAmount] = useState("");
    const [fieldError, setFieldError] = useState<string | undefined>();
    const topUp = useAdminTopUp();

    const submit = async () => {
        const value = Number(amount);
        if (amount.trim() === "" || !Number.isFinite(value) || value < MIN_TOP_UP_AMOUNT) {
            setFieldError(`Мінімальна сума поповнення — ${formatUah(MIN_TOP_UP_AMOUNT)}`);
            return;
        }

        setFieldError(undefined);
        try {
            const result = await topUp.mutateAsync({ userId: client.id, amount: value, method: "CASH" });
            onDone(result);
            onClose();
        } catch {
            //topUp.error shows an error
        }
    };

    return (
        <Modal
            open
            onClose={onClose}
            title="Поповнення готівкою"
            size="sm"
            footer={
                <>
                    <Button variant="secondary" onClick={onClose}>
                        Скасувати
                    </Button>
                    <Button type="submit" form={FORM_ID} loading={topUp.isPending}>
                        Поповнити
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
                    void submit();
                }}
            >
                <p className="text-sm text-gray-700">
                    Клієнт: <span className="font-medium">{client.username}</span>. Поточний баланс: {formatUah(client.balance)}.
                </p>

                <ActionError message={topUp.isError ? errorText(topUp.error) : null} />

                <Input
                    label="Сума, грн"
                    type="number"
                    min={MIN_TOP_UP_AMOUNT}
                    step="1"
                    value={amount}
                    error={fieldError}
                    onChange={(e) => {
                        setAmount(e.target.value);
                        if (fieldError) setFieldError(undefined);
                    }}
                />

                <div className="flex flex-wrap gap-2">
                    {TOP_UP_PRESETS.map((preset) => (
                        <Button
                            key={preset}
                            variant="secondary"
                            size="sm"
                            onClick={() => {
                                setAmount(String(preset));
                                setFieldError(undefined);
                            }}
                        >
                            {formatUah(preset)}
                        </Button>
                    ))}
                </div>

                <p className="text-xs text-gray-500">Спосіб: готівка в касі клубу. Операція потрапить у загальний журнал балансу.</p>
            </form>
        </Modal>
    );
}
