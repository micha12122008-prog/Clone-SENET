import { Button, Modal } from "../../ui";
import { useDeleteMenuItem } from "../../hooks/bar/bar.hooks";
import type { MenuItem } from "../../services/bar/bar.types";
import { ActionError } from "../zones/SectionHeader";
import { errorText } from "./bar.labels";

interface MenuItemDeleteModalProps {
    item: MenuItem;
    onClose: () => void;
    //The server hides (instead of deleting) a position that is already in the order history: the panel shows the server's message
    onDeactivated: (message: string) => void;
}

//Deleting a position needs a confirmation (DELETE /store/menu/:id)
export function MenuItemDeleteModal({ item, onClose, onDeactivated }: MenuItemDeleteModalProps) {
    const remove = useDeleteMenuItem();

    const handleDelete = async () => {
        try {
            const result = await remove.mutateAsync(item.id);
            if (result.deactivated) {
                onDeactivated(result.message ?? `Позицію «${item.name}» приховано з меню, бо вона є в історії замовлень.`);
            }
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
                    Видалити «{item.name}» з меню? Якщо позиція вже є в історії замовлень, сервер лише приховає її (вимкне «У наявності»).
                </p>
            </div>
        </Modal>
    );
}
