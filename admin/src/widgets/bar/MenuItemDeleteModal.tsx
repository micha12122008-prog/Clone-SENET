import { Button, Modal } from "../../ui";
import { useDeleteMenuItem } from "../../hooks/bar/bar.hooks";
import type { MenuItem } from "../../services/bar/bar.types";
import { ActionError } from "../zones/SectionHeader";
import { errorText } from "./bar.labels";

//Deleting a position needs a confirmation. BLIND(W6): DELETE /store/products/:id does not exist on the backend yet
export function MenuItemDeleteModal({ item, onClose }: { item: MenuItem; onClose: () => void }) {
    const remove = useDeleteMenuItem();

    const handleDelete = async () => {
        try {
            await remove.mutateAsync(item.id);
            onClose();
        } catch {
            //remove.error shows an error
        }
    };

    return (
        <Modal
            open
            onClose={onClose}
            size="sm"
            title="Видалити позицію"
            footer={
                <>
                    <Button variant="secondary" onClick={onClose}>
                        Скасувати
                    </Button>
                    <Button variant="danger" loading={remove.isPending} onClick={() => void handleDelete()}>
                        Видалити
                    </Button>
                </>
            }
        >
            <div className="flex flex-col gap-3">
                <ActionError message={remove.isError ? errorText(remove.error) : null} />
                <p className="text-sm text-gray-700">
                    Видалити «{item.name}» з меню? Якщо позиція вже є в замовленнях, її краще вимкнути (змінити «У наявності»).
                </p>
            </div>
        </Modal>
    );
}
