import { useEffect, useState } from "react";
import { cmsGet } from "./data/cms";
import { LoadCache } from "./data/sliceCache";

const cache = new LoadCache<string | null>();

/** `completedAt` of the CMS `data-import` record, or null when there is none (404 on prod until deployed). */
export function loadDataUpdate(): Promise<string | null> {
    return cache.get("data-import", async () => {
        try {
            const answer = await cmsGet<{
                data?: { completedAt?: string } | null;
            }>("data-import");
            return answer.data?.completedAt ?? null;
        } catch {
            return null;
        }
    });
}

/** `2026-11-13T13:59:15.967Z` to `13.11.2026` (the format the current frontend uses in both languages). */
export function formatUpdateDate(iso: string): string | null {
    const date = new Date(iso);
    if (Number.isNaN(date.getTime())) return null;
    const pad = (n: number): string => String(n).padStart(2, "0");
    return `${pad(date.getDate())}.${pad(
        date.getMonth() + 1
    )}.${date.getFullYear()}`;
}

/** The formatted last data update, or null while unknown or missing. A missing date is not an error. */
export function useDataUpdate(): string | null {
    const [date, setDate] = useState<string | null>(null);
    useEffect(() => {
        let alive = true;
        const run = async (): Promise<void> => {
            const iso = await loadDataUpdate();
            if (alive && iso) setDate(formatUpdateDate(iso));
        };
        void run();
        return () => {
            alive = false;
        };
    }, []);
    return date;
}
