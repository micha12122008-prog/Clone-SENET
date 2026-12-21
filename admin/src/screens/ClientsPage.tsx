import { ClientsPanel } from "../widgets/clients";

//Week 7: the client card of the admin. Search by nick or phone, the session history and the cash top-up
//(the top-up goes to the same balance journal as the client's training top-up).
export function ClientsPage() {
    return (
        <section className="flex flex-col gap-6">
            <h1 className="text-2xl font-semibold text-gray-900">Клієнти</h1>
            <ClientsPanel />
        </section>
    );
}
