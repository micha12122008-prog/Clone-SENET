import { useState } from "react";
import { Button, Modal, Select } from "../../ui";
import { usePlaces } from "../../hooks/places/places.hooks";
import { useRelocateSession } from "../../hooks/sessions/sessions.hooks";
import type { Session } from "../../services/sessions/sessions.types";
import { ActionError } from "../zones/SectionHeader";
import { errorText } from "./sessions.labels";

const FORM_ID = "session-relocate-form";

//Relocate: the session moves to another free place without losing the time
export function SessionRelocateModal({ session, onClose }: { session: Session; onClose: () => void }) {
    const [targetId, setTargetId] = useState("");
    const [fieldError, setFieldError] = useState<string | undefined>();

    const placesQuery = usePlaces({ status: "вільно" });
    const relocate = useRelocateSession();

    const freePlaces = (placesQuery.data ?? []).filter((place) => place.id !== session.computerId);

    const handleSubmit = async () => {
        if (!targetId) {
            setFieldError("Оберіть вільне місце");
            return;
        }
        try {
            await relocate.mutateAsync({ id: session.id, input: { newComputerId: targetId } });
            onClose();
        } catch {
            //relocate.error shows an error
        }
    };

    return (
        <Modal
            open
            onClose={onClose}
            size="sm"
            title={`Пересадити: ${session.computerName}`}
            footer={
                <>
                    <Button variant="secondary" onClick={onClose}>
                        Скасувати
                    </Button>
                    <Button type="submit" form={FORM_ID} loading={relocate.isPending}>
                        Пересадити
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
                <ActionError message={relocate.isError ? errorText(relocate.error) : null} />
                <ActionError message={placesQuery.isError ? errorText(placesQuery.error) : null} />

                <Select
                    label="Нове місце"
                    value={targetId}
                    error={fieldError}
                    hint={placesQuery.isFetching ? "Оновлення…" : freePlaces.length === 0 ? "Вільних місць немає" : undefined}
                    onChange={(e) => {
                        setTargetId(e.target.value);
                        if (fieldError) setFieldError(undefined);
                    }}
                >
                    <option value="">Оберіть місце</option>
                    {freePlaces.map((place) => (
                        <option key={place.id} value={place.id}>
                            {[place.zoneName, place.name].filter(Boolean).join(" · ")}
                        </option>
                    ))}
                </Select>
            </form>
        </Modal>
    );
}
