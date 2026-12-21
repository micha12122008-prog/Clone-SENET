import type { ReactNode } from "react";
import { QueryState } from "../../ui";

//A card of the analytics screen: the title, an optional toolbar and the content under QueryState
//(a skeleton while `data` is undefined, an error with a retry button, then the chart).
interface QueryLike<T> {
    data: T | undefined;
    isError: boolean;
    error: unknown;
    isFetching: boolean;
    refetch: () => unknown;
}

interface ChartCardProps<T> {
    title: string;
    caption?: string;
    toolbar?: ReactNode;
    query: QueryLike<T>;
    children: (data: T) => ReactNode;
}

export function ChartSkeleton() {
    return <div aria-hidden className="h-64 animate-pulse rounded-lg bg-gray-100" />;
}

export function EmptyChart({ text = "немає даних" }: { text?: string }) {
    return <p className="flex h-64 items-center justify-center text-lg font-medium text-gray-400">{text}</p>;
}

export function ChartCard<T>({ title, caption, toolbar, query, children }: ChartCardProps<T>) {
    return (
        <section aria-label={title} className="flex flex-col gap-3 rounded-lg border border-gray-200 bg-white p-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="flex flex-col">
                    <h2 className="text-sm font-medium text-gray-600">{title}</h2>
                    {caption && <p className="text-xs text-gray-500">{caption}</p>}
                </div>
                <div className="flex items-center gap-3">
                    {/* фонове оновлення, коли дані вже на екрані */}
                    {query.isFetching && query.data !== undefined && <span className="text-xs text-gray-400">Оновлення…</span>}
                    {toolbar}
                </div>
            </div>
            <QueryState query={query} skeleton={<ChartSkeleton />}>
                {children}
            </QueryState>
        </section>
    );
}
