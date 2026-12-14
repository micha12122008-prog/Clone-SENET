import { TournamentsPanel } from "../widgets/tournaments";

//Week 7: tournaments. The admin creates a tournament (game, format, date, prize pool, slots, entry fee, stream URL)
//and writes the winner of every match by hand. There is no bracket generator (ТЗ).
export function TournamentsPage() {
    return (
        <section className="flex flex-col gap-6">
            <h1 className="text-2xl font-semibold text-gray-900">Турніри</h1>
            <TournamentsPanel />
        </section>
    );
}
