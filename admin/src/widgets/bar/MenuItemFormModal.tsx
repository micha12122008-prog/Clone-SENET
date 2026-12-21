import { useForm } from "react-hook-form";
import { Button, Input, Modal, Select } from "../../ui";
import { useCreateMenuItem, useUpdateMenuItem } from "../../hooks/bar/bar.hooks";
import type { MenuCategory, MenuItem } from "../../services/bar/bar.types";
import { ActionError } from "../zones/SectionHeader";
import { MENU_CATEGORIES, errorText, isKnownCategory, menuCategoryLabel } from "./bar.labels";

interface MenuItemFormValues {
    name: string;
    category: MenuCategory;
    description: string;
    price: number;
    isAvailable: boolean;
}

interface MenuItemFormModalProps {
    //null — a new position. The modal is mounted only in an open state, so the form is clean every time
    item: MenuItem | null;
    //Prefilled name for a new position (the «Димочок» shortcut)
    presetName?: string;
    onClose: () => void;
}

const FORM_ID = "menu-item-form";

//Add / edit a menu position (POST /store/menu, PATCH /store/menu/:id)
export function MenuItemFormModal({ item, presetName, onClose }: MenuItemFormModalProps) {
    const create = useCreateMenuItem();
    const update = useUpdateMenuItem();
    const mutation = item ? update : create;

    const {
        register,
        handleSubmit,
        formState: { errors },
    } = useForm<MenuItemFormValues>({
        defaultValues: {
            name: item?.name ?? presetName ?? "",
            category: (item?.category as MenuCategory | undefined) ?? MENU_CATEGORIES[0],
            description: item?.description ?? "",
            price: item?.price ?? 0,
            isAvailable: item?.isAvailable ?? true,
        },
    });

    //A legacy category (an old database) is not in the ТЗ list: it stays selectable, but it is sent only if the admin changes it,
    //because the backend accepts only the 7 categories of the ТЗ
    const categoryCodes: string[] = item && item.category && !isKnownCategory(item.category) ? [item.category, ...MENU_CATEGORIES] : [...MENU_CATEGORIES];

    const onSubmit = handleSubmit(async (values) => {
        try {
            if (item) {
                await update.mutateAsync({
                    id: item.id,
                    input: {
                        name: values.name.trim(),
                        ...(values.category !== item.category ? { category: values.category } : {}),
                        description: values.description.trim(),
                        price: values.price,
                        isAvailable: values.isAvailable,
                    },
                });
            } else {
                await create.mutateAsync({
                    name: values.name.trim(),
                    category: values.category,
                    description: values.description.trim() || undefined,
                    price: values.price,
                    isAvailable: values.isAvailable,
                });
            }
            onClose();
        } catch {
            //mutation.error shows an error
        }
    });

    return (
        <Modal
            open
            onClose={onClose}
            title={item ? "Редагувати позицію" : "Нова позиція меню"}
            footer={
                <>
                    <Button variant="secondary" onClick={onClose}>
                        Скасувати
                    </Button>
                    <Button type="submit" form={FORM_ID} loading={mutation.isPending}>
                        Зберегти
                    </Button>
                </>
            }
        >
            <form
                id={FORM_ID}
                noValidate
                className="flex flex-col gap-4"
                onSubmit={(e) => {
                    void onSubmit(e);
                }}
            >
                <ActionError message={mutation.isError ? errorText(mutation.error) : null} />

                <Input label="Назва" error={errors.name?.message} {...register("name", { required: "Введіть назву" })} />

                <Select label="Категорія" {...register("category", { required: true })}>
                    {categoryCodes.map((code) => (
                        <option key={code} value={code}>
                            {menuCategoryLabel(code)}
                        </option>
                    ))}
                </Select>

                <Input label="Опис" {...register("description")} />

                <Input
                    label="Ціна, грн"
                    type="number"
                    step="0.01"
                    error={errors.price?.message}
                    {...register("price", {
                        valueAsNumber: true,
                        required: "Вкажіть ціну",
                        min: { value: 0.01, message: "Ціна має бути більшою за нуль" },
                    })}
                />

                <label className="flex items-center gap-2 text-sm text-gray-700">
                    <input type="checkbox" className="size-4" {...register("isAvailable")} />У наявності (клієнт бачить позицію в меню)
                </label>
            </form>
        </Modal>
    );
}
