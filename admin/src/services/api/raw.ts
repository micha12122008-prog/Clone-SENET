//Helpers for adapters (mappers) that read server responses whose shape is not guaranteed (e.g. blind week 7 endpoints).
//Week 7: used by the tournaments and clients mappers.

export type Raw = Record<string, unknown>;

export const isRaw = (value: unknown): value is Raw => typeof value === "object" && value !== null;

export const str = (value: unknown): string | null => (typeof value === "string" && value !== "" ? value : null);

//Prisma Decimal is serialized as a string, so both numbers and numeric strings are accepted
export const num = (value: unknown): number => {
    const n = typeof value === "number" ? value : Number(value);
    return Number.isFinite(n) ? n : 0;
};

//A list comes either as a plain array or as an object { items }
export function asList(data: unknown): Raw[] {
    const list = Array.isArray(data) ? data : isRaw(data) && Array.isArray(data.items) ? data.items : [];
    return list.filter(isRaw);
}
