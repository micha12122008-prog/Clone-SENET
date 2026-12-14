import { useState } from "react";
import { Input } from "../../ui";
import { useClientSearch } from "../../hooks/clients/clients.hooks";
import { useDebouncedValue } from "../../hooks/useDebouncedValue";
import type { ClientProfile } from "../../services/clients/clients.types";
import { cn } from "../../helpers/cn";
import { ActionError } from "../zones/SectionHeader";
import { ClientCard } from "./ClientCard";
import { clientFullName, errorText, formatUah, normalizeSearchTerm } from "./clients.labels";

//Week 7: search of a client by nick or phone. A found client opens the card: session history and cash top-up.
export function ClientsPanel() {
    const [search, setSearch] = useState("");
    const [selected, setSelected] = useState<ClientProfile | null>(null);

    const debounced = useDebouncedValue(search);
    const query = useClientSearch(normalizeSearchTerm(debounced));

    const items = query.data?.items ?? [];
    const settled = query.data !== undefined && debounced.trim() === search.trim();

    return (
        <section className="flex flex-col gap-6">
            <div className="flex max-w-xl flex-col gap-2">
                <Input
                    label="Пошук клієнта"
                    placeholder="Нік або телефон"
                    hint="Введіть від 2 символів"
                    value={search}
                    onChange={(e) => setSearch(e.target.value)}
                />

                {query.isError && <ActionError message={errorText(query.error)} />}
                {query.isFetching && <p className="text-xs text-gray-400">Пошук…</p>}

                {items.length > 0 && (
                    <ul className="divide-y divide-gray-100 rounded-lg border border-gray-200 bg-white">
                        {items.map((client) => (
                            <li key={client.id}>
                                <button
                                    type="button"
                                    aria-pressed={selected?.id === client.id}
                                    className={cn(
                                        "flex w-full items-center justify-between gap-3 px-3 py-2 text-left text-sm text-gray-900 hover:bg-gray-50",
                                        selected?.id === client.id && "bg-blue-50",
                                    )}
                                    onClick={() => setSelected(client)}
                                >
                                    <span className="flex flex-col">
                                        <span className="font-medium">{client.username}</span>
                                        <span className="text-xs text-gray-500">
                                            {clientFullName(client) !== "—" ? `${clientFullName(client)} · ` : ""}
                                            {client.phone || "телефон не вказано"}
                                        </span>
                                    </span>
                                    <span className="text-gray-600">{formatUah(client.balance)}</span>
                                </button>
                            </li>
                        ))}
                    </ul>
                )}

                {settled && items.length === 0 && <p className="text-sm text-gray-500">Нікого не знайдено</p>}
            </div>

            {selected ? (
                <ClientCard key={selected.id} client={selected} />
            ) : (
                <p className="text-sm text-gray-500">Знайдіть клієнта, щоб побачити його історію сесій і поповнити баланс готівкою.</p>
            )}
        </section>
    );
}
