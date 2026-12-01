import { useState } from "react";
import { Button, Input, Modal } from "../../ui";
import { useExtendSession } from "../../hooks/sessions/sessions.hooks";
import type { Session } from "../../services/sessions/sessions.types";
import { ActionError } from "../zones/SectionHeader";
import { EXTEND_PRESETS, MAX_EXTEND_MINUTES, errorText } from "./sessions.labels";

const FORM_ID = "session-extend-form";

//Add time: the number of minutes is added to the end of the session
export function SessionExtendModal({ session, onClose }: { session: Session; onClose: () => void }) {
    const [minutes, setMinutes] = useState("30");
    const [fieldError, setFieldError] = useState<string | undefined>();
    const extend = useExtendSession();

    const handleSubmit = async () => {
        const value = Number(minutes);
        if (!Number.isInteger(value) || value < 1 || value > MAX_EXTEND_MINUTES) {
            setFieldError(`Вкажіть ціле число хвилин від 1 до ${MAX_EXTEND_MINUTES}`);
            return;
        }
        try {
            await extend.mutateAsync({ id: session.id, input: { additionalMinutes: value } });
            onClose();
        } catch {
            //extend.error shows an error
        }
    };

    return (
        <Modal
            open
            onClose={onClose}
            size="sm"
            title={`Додати час: ${session.computerName}`}
            footer={
                <>
                    <Button variant="secondary" onClick={onClose}>
                        Скасувати
                    </Button>
                    <Button type="submit" form={FORM_ID} loading={extend.isPending}>
                        Додати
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
                <ActionError message={extend.isError ? errorText(extend.error) : null} />

                <Input
                    label="Хвилин"
                    type="number"
                    inputMode="numeric"
                    min={1}
                    max={MAX_EXTEND_MINUTES}
                    value={minutes}
                    error={fieldError}
                    onChange={(e) => {
                        setMinutes(e.target.value);
                        if (fieldError) setFieldError(undefined);
                    }}
                />

                <div className="flex gap-2">
                    {EXTEND_PRESETS.map((value) => (
                        <Button key={value} variant="secondary" size="sm" onClick={() => setMinutes(String(value))}>
                            +{value} хв
                        </Button>
                    ))}
                </div>
            </form>
        </Modal>
    );
}
