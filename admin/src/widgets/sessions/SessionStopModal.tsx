import { useState } from "react";
import { Button, Modal, Select } from "../../ui";
import { useStopSession } from "../../hooks/sessions/sessions.hooks";
import type { PaymentMethod, Session } from "../../services/sessions/sessions.types";
import { ActionError } from "../zones/SectionHeader";
import {
    PAYMENT_METHODS,
    PAYMENT_METHOD_LABEL,
    errorText,
    formatUah,
    hasClient,
    sessionClientLabel,
    sessionCost,
} from "./sessions.labels";

const FORM_ID = "session-stop-form";

interface SessionStopModalProps {
    session: Session;
    onClose: () => void;
    onStopped: (sessionId: string) => void;
}

//Stop: the payment method is chosen here; an early stop frees the place (the server does it)
export function SessionStopModal({ session, onClose, onStopped }: SessionStopModalProps) {
    const [method, setMethod] = useState<PaymentMethod>("CASH");
    const stop = useStopSession();
    const cost = sessionCost(session);

    const handleSubmit = async () => {
        try {
            await stop.mutateAsync({ id: session.id, input: { paymentMethod: method } });
            onStopped(session.id);
        } catch {
            //stop.error shows an error
        }
    };

    return (
        <Modal
            open
            onClose={onClose}
            size="sm"
            title={`Завершити сесію ${session.computerName}`}
            footer={
                <>
                    <Button variant="secondary" onClick={onClose}>
                        Скасувати
                    </Button>
                    <Button type="submit" form={FORM_ID} variant="danger" loading={stop.isPending}>
                        Завершити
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
                <ActionError message={stop.isError ? errorText(stop.error) : null} />

                <p className="text-sm text-gray-700">
                    Клієнт: {sessionClientLabel(session)}. До списання за даними сервера:{" "}
                    <strong>{cost === undefined ? "—" : formatUah(cost)}</strong>. Після завершення місце звільниться, а чек
                    можна буде надрукувати.
                </p>

                <Select
                    label="Спосіб оплати"
                    value={method}
                    hint={hasClient(session) ? undefined : "Гостьова сесія: списання з балансу недоступне"}
                    onChange={(e) => setMethod(e.target.value as PaymentMethod)}
                >
                    {PAYMENT_METHODS.map((value) => (
                        <option key={value} value={value} disabled={value === "BALANCE" && !hasClient(session)}>
                            {PAYMENT_METHOD_LABEL[value]}
                        </option>
                    ))}
                </Select>
            </form>
        </Modal>
    );
}
