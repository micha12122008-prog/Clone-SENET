import { useForm } from "react-hook-form";
import { Button, Input, Modal, Select } from "../../ui";
import { useCreateTournament } from "../../hooks/tournaments/tournaments.hooks";
import type { BracketType, TournamentFormat, TournamentGame } from "../../services/tournaments/tournaments.types";
import { ActionError } from "../zones/SectionHeader";
import {
    BRACKET_LABEL,
    BRACKET_TYPES,
    FORMAT_LABEL,
    TOURNAMENT_FORMATS,
    TOURNAMENT_GAMES,
    errorText,
    gameLabel,
    isHttpUrl,
    localInputToIso,
    nextHourLocalInput,
} from "./tournaments.labels";

interface TournamentFormValues {
    title: string;
    game: TournamentGame;
    format: TournamentFormat;
    bracketType: BracketType;
    startTime: string;
    prizePool: number;
    entryFee: number;
    maxParticipants: number;
    streamUrl: string;
}

const FORM_ID = "tournament-form";

//Create a tournament (POST /tournaments): game, format (1×1 / 5×5), bracket type, date, prize pool, slots, entry fee, stream URL.
//The format and the bracket type are only fields: nothing is generated from them (ТЗ: there is no bracket generator).
//BLIND-W7: the week 6 backend (week-1 skeleton) accepts `bracketType` but does not save it, so the list may show only the format until week 7.
export function TournamentFormModal({ onClose }: { onClose: () => void }) {
    const create = useCreateTournament();

    const {
        register,
        handleSubmit,
        formState: { errors },
    } = useForm<TournamentFormValues>({
        defaultValues: {
            title: "",
            game: TOURNAMENT_GAMES[0],
            format: TOURNAMENT_FORMATS[0],
            bracketType: BRACKET_TYPES[0],
            startTime: nextHourLocalInput(),
            prizePool: 0,
            entryFee: 0,
            maxParticipants: 16,
            streamUrl: "",
        },
    });

    const onSubmit = handleSubmit(async (values) => {
        const streamUrl = values.streamUrl.trim();
        try {
            await create.mutateAsync({
                title: values.title.trim(),
                game: values.game,
                format: values.format,
                bracketType: values.bracketType,
                prizePool: values.prizePool,
                entryFee: values.entryFee,
                maxParticipants: values.maxParticipants,
                startTime: localInputToIso(values.startTime),
                streamUrl: streamUrl || undefined,
            });
            onClose();
        } catch {
            //create.error shows an error
        }
    });

    return (
        <Modal
            open
            onClose={onClose}
            title="Новий турнір"
            footer={
                <>
                    <Button variant="secondary" onClick={onClose}>
                        Скасувати
                    </Button>
                    <Button type="submit" form={FORM_ID} loading={create.isPending}>
                        Створити турнір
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
                <ActionError message={create.isError ? errorText(create.error) : null} />

                <Input label="Назва" error={errors.title?.message} {...register("title", { required: "Введіть назву" })} />

                <div className="grid gap-4 sm:grid-cols-2">
                    <Select label="Гра" {...register("game", { required: true })}>
                        {TOURNAMENT_GAMES.map((code) => (
                            <option key={code} value={code}>
                                {gameLabel(code)}
                            </option>
                        ))}
                    </Select>

                    <Select label="Формат" {...register("format", { required: true })}>
                        {TOURNAMENT_FORMATS.map((code) => (
                            <option key={code} value={code}>
                                {FORMAT_LABEL[code]}
                            </option>
                        ))}
                    </Select>
                </div>

                <Select
                    label="Тип сітки"
                    hint="Лише поле: сітка не генерується, матчі вносить адмін"
                    {...register("bracketType", { required: true })}
                >
                    {BRACKET_TYPES.map((code) => (
                        <option key={code} value={code}>
                            {BRACKET_LABEL[code]}
                        </option>
                    ))}
                </Select>

                <Input
                    label="Дата і час початку"
                    type="datetime-local"
                    error={errors.startTime?.message}
                    {...register("startTime", { required: "Вкажіть дату і час" })}
                />

                <div className="grid gap-4 sm:grid-cols-3">
                    <Input
                        label="Призовий фонд, грн"
                        type="number"
                        step="1"
                        error={errors.prizePool?.message}
                        {...register("prizePool", {
                            valueAsNumber: true,
                            required: "Вкажіть суму",
                            min: { value: 0, message: "Не менше нуля" },
                        })}
                    />
                    <Input
                        label="Внесок, грн"
                        type="number"
                        step="1"
                        hint="0 — безкоштовна заявка"
                        error={errors.entryFee?.message}
                        {...register("entryFee", {
                            valueAsNumber: true,
                            required: "Вкажіть суму",
                            min: { value: 0, message: "Не менше нуля" },
                        })}
                    />
                    <Input
                        label="Слоти"
                        type="number"
                        step="1"
                        error={errors.maxParticipants?.message}
                        {...register("maxParticipants", {
                            valueAsNumber: true,
                            required: "Вкажіть кількість",
                            min: { value: 2, message: "Мінімум 2 слоти" },
                            validate: (value) => Number.isInteger(value) || "Ціле число",
                        })}
                    />
                </div>

                <Input
                    label="Посилання на стрім"
                    placeholder="https://twitch.tv/..."
                    error={errors.streamUrl?.message}
                    {...register("streamUrl", {
                        validate: (value) => value.trim() === "" || isHttpUrl(value.trim()) || "Потрібне посилання, що починається з http:// або https://",
                    })}
                />
            </form>
        </Modal>
    );
}
