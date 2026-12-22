import { useState, type ReactNode } from "react";
import { Button, Input, Modal, QueryState, StatusBadge, Table, type Column } from "../../ui";
import { useCreateMatch, useSetMatchWinner, useTournament } from "../../hooks/tournaments/tournaments.hooks";
import type { TournamentDetails, TournamentMatch } from "../../services/tournaments/tournaments.types";
import { ActionError } from "../zones/SectionHeader";
import {
    STATUS_LABEL,
    STATUS_TONE,
    entryFeeLabel,
    errorText,
    formatDateTime,
    formatLabel,
    gameLabel,
    isHttpUrl,
} from "./tournaments.labels";

interface TournamentMatchesModalProps {
    tournamentId: string;
    onClose: () => void;
}

const PARTICIPANTS_LIST_ID = "tournament-participants";

//The tournament card: the ordered match list. The admin adds a match row and writes the winner by hand —
//there is no bracket generator and the winner never appears before the admin writes it (ТЗ).
export function TournamentMatchesModal({ tournamentId, onClose }: TournamentMatchesModalProps) {
    const query = useTournament(tournamentId);

    return (
        <Modal open onClose={onClose} title={query.data?.title ?? "Турнір"} size="lg" footer={<Button variant="secondary" onClick={onClose}>Закрити</Button>}>
            <QueryState query={query}>{(tournament) => <TournamentBody tournament={tournament} />}</QueryState>
        </Modal>
    );
}

function TournamentBody({ tournament }: { tournament: TournamentDetails }) {
    const [editing, setEditing] = useState<TournamentMatch | null>(null);
    const nextOrderIndex = tournament.matches.reduce((max, match) => Math.max(max, match.orderIndex), 0) + 1;

    const columns: Column<TournamentMatch>[] = [
        { key: "order", header: "№", render: (m) => tournament.matches.indexOf(m) + 1 },
        {
            key: "participants",
            header: "Учасники",
            render: (m) => (
                <span className="font-medium">
                    {m.participant1} <span className="font-normal text-gray-400">vs</span> {m.participant2}
                </span>
            ),
        },
        { key: "score", header: "Рахунок", render: (m) => (m.winnerName ? `${m.score1} : ${m.score2}` : "—") },
        {
            key: "winner",
            header: "Переможець",
            //The winner is shown only after the admin has written it
            render: (m) =>
                m.winnerName ? <StatusBadge tone="success">{m.winnerName}</StatusBadge> : <StatusBadge tone="neutral">Не вписано</StatusBadge>,
        },
        {
            key: "actions",
            header: "",
            className: "text-right",
            render: (m) => (
                <Button variant="ghost" size="sm" onClick={() => setEditing(m)}>
                    {m.winnerName ? "Змінити" : "Вписати переможця"}
                </Button>
            ),
        },
    ];

    return (
        <div className="flex flex-col gap-5">
            <dl className="grid gap-x-6 gap-y-2 text-sm sm:grid-cols-2">
                <Info label="Статус">
                    <StatusBadge tone={STATUS_TONE[tournament.status]}>{STATUS_LABEL[tournament.status]}</StatusBadge>
                </Info>
                <Info label="Гра">{gameLabel(tournament.game)}</Info>
                <Info label="Формат">{formatLabel(tournament)}</Info>
                <Info label="Початок">{tournament.startTime ? formatDateTime(tournament.startTime) : "—"}</Info>
                <Info label="Внесок">{entryFeeLabel(tournament)}</Info>
                <Info label="Заявки">
                    {tournament.applicants.length} / {tournament.maxSlots}
                </Info>
                <Info label="Стрім">
                    {tournament.streamUrl && isHttpUrl(tournament.streamUrl) ? (
                        <a href={tournament.streamUrl} target="_blank" rel="noopener noreferrer" className="text-blue-600 hover:underline">
                            {tournament.streamUrl}
                        </a>
                    ) : (
                        "—"
                    )}
                </Info>
            </dl>

            {tournament.applicants.length > 0 && (
                <div className="flex flex-col gap-1">
                    <h3 className="text-sm font-medium text-gray-700">Учасники</h3>
                    <ul className="flex flex-wrap gap-2">
                        {tournament.applicants.map((applicant) => (
                            <li key={applicant.id}>
                                <StatusBadge tone="info">
                                    {applicant.label}
                                    {applicant.members.length > 0 ? ` (${applicant.members.join(", ")})` : ""}
                                </StatusBadge>
                            </li>
                        ))}
                    </ul>
                </div>
            )}

            <section className="flex flex-col gap-3">
                <h3 className="text-sm font-medium text-gray-700">Матчі (упорядкований список)</h3>
                <Table columns={columns} data={tournament.matches} getRowId={(m) => m.id} emptyText="Матчів ще немає. Додайте перший нижче." />

                {editing && (
                    <WinnerForm
                        key={editing.id}
                        tournamentId={tournament.id}
                        match={editing}
                        position={tournament.matches.findIndex((m) => m.id === editing.id) + 1}
                        onDone={() => setEditing(null)}
                    />
                )}

                <MatchForm tournament={tournament} nextOrderIndex={nextOrderIndex} />
            </section>
        </div>
    );
}

function Info({ label, children }: { label: string; children: ReactNode }) {
    return (
        <div className="flex justify-between gap-4 border-b border-gray-100 py-1">
            <dt className="text-gray-500">{label}</dt>
            <dd className="text-right text-gray-900">{children}</dd>
        </div>
    );
}

//Add a row to the ordered match list. The names can be typed freely or picked from the applications (datalist).
//BLIND-W7: POST /tournaments/:id/matches is not in the week 6 backend — this form will fail with 404 until week 7.
function MatchForm({ tournament, nextOrderIndex }: { tournament: TournamentDetails; nextOrderIndex: number }) {
    const [participant1, setParticipant1] = useState("");
    const [participant2, setParticipant2] = useState("");
    const [fieldError, setFieldError] = useState<string | undefined>();
    const create = useCreateMatch();

    const submit = async () => {
        const first = participant1.trim();
        const second = participant2.trim();

        if (!first || !second) {
            setFieldError("Вкажіть обох учасників");
            return;
        }
        if (first.toLowerCase() === second.toLowerCase()) {
            setFieldError("Учасники матчу мають бути різними");
            return;
        }

        setFieldError(undefined);
        try {
            await create.mutateAsync({
                tournamentId: tournament.id,
                input: { participant1: first, participant2: second, orderIndex: nextOrderIndex },
            });
            setParticipant1("");
            setParticipant2("");
        } catch {
            //create.error shows an error
        }
    };

    return (
        <form
            className="flex flex-col gap-3 rounded-lg border border-gray-200 bg-gray-50 p-4"
            onSubmit={(e) => {
                e.preventDefault();
                void submit();
            }}
        >
            <h4 className="text-sm font-medium text-gray-700">Додати матч</h4>
            <ActionError message={create.isError ? errorText(create.error) : null} />

            <datalist id={PARTICIPANTS_LIST_ID}>
                {tournament.applicants.map((applicant) => (
                    <option key={applicant.id} value={applicant.label} />
                ))}
            </datalist>

            <div className="grid gap-3 sm:grid-cols-2">
                <Input
                    label="Учасник 1"
                    list={PARTICIPANTS_LIST_ID}
                    value={participant1}
                    onChange={(e) => setParticipant1(e.target.value)}
                />
                <Input
                    label="Учасник 2"
                    list={PARTICIPANTS_LIST_ID}
                    value={participant2}
                    error={fieldError}
                    onChange={(e) => setParticipant2(e.target.value)}
                />
            </div>

            <div className="flex justify-end">
                <Button type="submit" size="sm" loading={create.isPending}>
                    Додати матч
                </Button>
            </div>
        </form>
    );
}

//The admin writes the winner of a match by hand: one of the two participants and the final score.
//BLIND-W7: PATCH .../matches/:matchId exists in the week-1 skeleton (winner is sent as `winnerId`, stored as `winnerName`);
//the field name and whether it expects a name or an id may change in week 7.
function WinnerForm({
    tournamentId,
    match,
    position,
    onDone,
}: {
    tournamentId: string;
    match: TournamentMatch;
    position: number;
    onDone: () => void;
}) {
    const [winner, setWinner] = useState(match.winnerName ?? "");
    const [score1, setScore1] = useState(String(match.score1));
    const [score2, setScore2] = useState(String(match.score2));
    const [fieldError, setFieldError] = useState<string | undefined>();
    const setMatchWinner = useSetMatchWinner();

    const isValidScore = (value: string) => value.trim() !== "" && Number.isInteger(Number(value)) && Number(value) >= 0;

    const submit = async () => {
        if (!winner) {
            setFieldError("Оберіть переможця");
            return;
        }
        if (!isValidScore(score1) || !isValidScore(score2)) {
            setFieldError("Рахунок — цілі числа, не менше нуля");
            return;
        }

        setFieldError(undefined);
        try {
            await setMatchWinner.mutateAsync({
                tournamentId,
                matchId: match.id,
                input: { score1: Number(score1), score2: Number(score2), winner },
            });
            onDone();
        } catch {
            //setMatchWinner.error shows an error
        }
    };

    return (
        <form
            className="flex flex-col gap-3 rounded-lg border border-blue-200 bg-blue-50 p-4"
            onSubmit={(e) => {
                e.preventDefault();
                void submit();
            }}
        >
            <h4 className="text-sm font-medium text-gray-800">Переможець матчу №{position}</h4>
            <ActionError message={setMatchWinner.isError ? errorText(setMatchWinner.error) : null} />

            <fieldset className="flex flex-col gap-2">
                <legend className="sr-only">Переможець</legend>
                {[match.participant1, match.participant2].map((name) => (
                    <label key={name} className="flex items-center gap-2 text-sm text-gray-900">
                        <input
                            type="radio"
                            name={`winner-${match.id}`}
                            className="size-4"
                            checked={winner === name}
                            onChange={() => setWinner(name)}
                        />
                        {name}
                    </label>
                ))}
            </fieldset>

            <div className="grid gap-3 sm:grid-cols-2">
                <Input label={`Рахунок: ${match.participant1}`} type="number" min={0} step={1} value={score1} onChange={(e) => setScore1(e.target.value)} />
                <Input label={`Рахунок: ${match.participant2}`} type="number" min={0} step={1} value={score2} error={fieldError} onChange={(e) => setScore2(e.target.value)} />
            </div>

            <div className="flex justify-end gap-2">
                <Button variant="secondary" size="sm" onClick={onDone}>
                    Скасувати
                </Button>
                <Button type="submit" size="sm" loading={setMatchWinner.isPending}>
                    Зберегти переможця
                </Button>
            </div>
        </form>
    );
}
