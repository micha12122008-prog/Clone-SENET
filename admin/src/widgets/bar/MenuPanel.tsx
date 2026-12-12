import { useCallback, useState } from "react";
import { Button, QueryState, Select, StatusBadge, Table, type Column } from "../../ui";
import { useMenu, useUpdateMenuItem } from "../../hooks/bar/bar.hooks";
import type { MenuItem } from "../../services/bar/bar.types";
import { ActionError, SectionHeader } from "../zones/SectionHeader";
import { MenuItemDeleteModal } from "./MenuItemDeleteModal";
import { MenuItemFormModal } from "./MenuItemFormModal";
import { MENU_CATEGORIES, SMOKE_ITEM_NAME, errorText, formatUah, isSmokeItem, menuCategoryLabel } from "./bar.labels";

//The form state: `item: null` — a new position, `presetName` — the «Димочок» shortcut
type FormState = { item: MenuItem | null; presetName?: string };

//The bar menu: add a position, edit it, switch availability, delete
export function MenuPanel() {
    const [category, setCategory] = useState("");
    const [form, setForm] = useState<FormState | null>(null);
    const [deleting, setDeleting] = useState<MenuItem | null>(null);
    const [actionError, setActionError] = useState<string | null>(null);
    const [notice, setNotice] = useState<string | null>(null);

    const query = useMenu();
    const update = useUpdateMenuItem();

    const closeForm = useCallback(() => setForm(null), []);//stable: Modal re-subscribes its effects (and focus) when onClose changes
    const closeDelete = useCallback(() => setDeleting(null), []);

    const toggleAvailability = (item: MenuItem) => {
        setActionError(null);
        setNotice(null);
        update.mutate(
            { id: item.id, input: { isAvailable: !item.isAvailable } },
            { onError: (e) => setActionError(errorText(e)) },
        );
    };

    const isToggling = (id: string) => update.isPending && update.variables?.id === id;

    const columns: Column<MenuItem>[] = [
        {
            key: "name",
            header: "Назва",
            render: (item) => (
                <span className="flex flex-col">
                    <span className="font-medium">{item.name}</span>
                    {item.description && <span className="text-xs text-gray-500">{item.description}</span>}
                </span>
            ),
        },
        { key: "category", header: "Категорія", render: (item) => menuCategoryLabel(item.category) },
        { key: "price", header: "Ціна", render: (item) => formatUah(item.price) },
        {
            key: "available",
            header: "Наявність",
            render: (item) => (
                <StatusBadge tone={item.isAvailable ? "success" : "neutral"}>{item.isAvailable ? "У наявності" : "Вимкнено"}</StatusBadge>
            ),
        },
        {
            key: "actions",
            header: "",
            className: "text-right",
            render: (item) => (
                <span className="flex justify-end gap-2">
                    <Button variant="ghost" size="sm" loading={isToggling(item.id)} onClick={() => toggleAvailability(item)}>
                        {item.isAvailable ? "Вимкнути" : "Увімкнути"}
                    </Button>
                    <Button variant="ghost" size="sm" onClick={() => setForm({ item })}>
                        Редагувати
                    </Button>
                    <Button variant="ghost" size="sm" onClick={() => setDeleting(item)}>
                        Видалити
                    </Button>
                </span>
            ),
        },
    ];

    return (
        <section className="flex flex-col gap-4">
            <SectionHeader
                title="Меню бару"
                isLoading={query.isLoading}
                isFetching={query.isFetching}
                onRefresh={() => void query.refetch()}
            >
                <Button
                    size="sm"
                    onClick={() => {
                        setNotice(null);
                        setForm({ item: null });
                    }}
                >
                    Додати позицію
                </Button>
            </SectionHeader>

            <div className="max-w-xs">
                <Select aria-label="Фільтр за категорією" value={category} onChange={(e) => setCategory(e.target.value)}>
                    <option value="">Усі категорії</option>
                    {MENU_CATEGORIES.map((code) => (
                        <option key={code} value={code}>
                            {menuCategoryLabel(code)}
                        </option>
                    ))}
                </Select>
            </div>

            <ActionError message={actionError} />
            {notice && <p className="rounded-lg bg-yellow-50 px-3 py-2 text-sm text-yellow-800">{notice}</p>}

            <QueryState query={query}>
                {({ items }) => (
                    <>
                        {/* ТЗ: окрема позиція «Димочок» (звичайна позиція меню, без реферальної логіки) */}
                        {!items.some((item) => isSmokeItem(item.name)) && (
                            <div className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-dashed border-gray-300 bg-gray-50 px-4 py-3 text-sm text-gray-700">
                                <span>У меню ще немає позиції «{SMOKE_ITEM_NAME}».</span>
                                <Button variant="secondary" size="sm" onClick={() => setForm({ item: null, presetName: SMOKE_ITEM_NAME })}>
                                    Додати «{SMOKE_ITEM_NAME}»
                                </Button>
                            </div>
                        )}

                        <Table
                            columns={columns}
                            data={items.filter((item) => !category || item.category === category)}
                            getRowId={(item) => item.id}
                            emptyText="У меню ще немає позицій"
                        />
                    </>
                )}
            </QueryState>

            {form && <MenuItemFormModal item={form.item} presetName={form.presetName} onClose={closeForm} />}
            {deleting && <MenuItemDeleteModal item={deleting} onClose={closeDelete} onDeactivated={setNotice} />}
        </section>
    );
}
