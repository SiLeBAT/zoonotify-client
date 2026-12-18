import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { DatasetDefinition, OrganismOption, Slice } from "./model";
import { englishName, Language, Vocabulary } from "./urlState";
import { loadVocabulary } from "./data/vocabulary";

export type Load<T> =
    | { status: "loading" }
    | { status: "error" }
    | { status: "ready"; value: T };

const LOADING = { status: "loading" } as const;

export interface DatasetData {
    organisms: Load<{ options: OrganismOption[]; vocabulary: Vocabulary }>;
    /** The organism the URL asks for, else the first chip. Undefined until the chips are loaded. */
    organism: OrganismOption | undefined;
    /** The URL named an organism the data does not have (the shell replaces it and says so). */
    organismUnknown: boolean;
    slice: Load<Slice>;
    /** Asks again after a failure. */
    retry: () => void;
}

/**
 * Loads what a dataset needs, in two steps that the shell shows separately: the organism chips
 * (and the names to resolve a URL against), then the slice of the chosen organism.
 *
 * Latest wins: every load carries a ticket, and an answer for an older ticket is dropped, so a
 * slow organism can never overwrite a newer choice. The loaders cache, so coming back to a slice
 * is instant and a view switch (same organism) never reaches here at all.
 *
 * `requested` is the organism name from the URL (either language), or undefined for "first chip".
 */
export function useDataset(
    dataset: DatasetDefinition,
    language: Language,
    requested: string | undefined
): DatasetData {
    const [attempt, setAttempt] = useState(0);
    const [organisms, setOrganisms] =
        useState<DatasetData["organisms"]>(LOADING);
    const [loaded, setSlice] = useState<Load<Slice>>(LOADING);
    const ticket = useRef(0);

    useEffect(() => {
        const mine = ++ticket.current;
        setOrganisms(LOADING);
        const run = async (): Promise<void> => {
            try {
                const [options, vocabulary] = await Promise.all([
                    dataset.loadOrganisms(language),
                    loadVocabulary(dataset.lookups),
                ]);
                if (mine === ticket.current)
                    setOrganisms({
                        status: "ready",
                        value: { options, vocabulary },
                    });
            } catch {
                if (mine === ticket.current) setOrganisms({ status: "error" });
            }
        };
        void run();
        return () => {
            ticket.current += 1;
        };
    }, [dataset, language, attempt]);

    const { organism, organismUnknown } = useMemo(() => {
        if (organisms.status !== "ready")
            return { organism: undefined, organismUnknown: false };
        const { options, vocabulary } = organisms.value;
        if (requested === undefined)
            return { organism: options[0], organismUnknown: false };
        const en = englishName(vocabulary, "microorganism", requested);
        const hit = options.find((o) => o.en === (en ?? requested));
        return hit
            ? { organism: hit, organismUnknown: false }
            : { organism: options[0], organismUnknown: true };
    }, [organisms, requested]);

    // A slice already in memory is used in the same render: no loading state, no remount.
    const cached = organism
        ? dataset.peekSlice?.(organism, language)
        : undefined;
    const slice: Load<Slice> = cached
        ? { status: "ready", value: cached }
        : loaded;

    const sliceTicket = useRef(0);
    const documentId = organism?.documentId;
    useEffect(() => {
        const mine = ++sliceTicket.current;
        if (!organism) {
            setSlice(LOADING);
            return undefined;
        }
        if (dataset.peekSlice?.(organism, language)) return undefined;
        setSlice(LOADING);
        const run = async (): Promise<void> => {
            try {
                const value = await dataset.loadSlice(organism, language);
                if (mine === sliceTicket.current)
                    setSlice({ status: "ready", value });
            } catch {
                if (mine === sliceTicket.current) setSlice({ status: "error" });
            }
        };
        void run();
        return () => {
            sliceTicket.current += 1;
        };
        // `organism` is identified by its documentId; the object may be rebuilt.
    }, [dataset, language, documentId, attempt]);

    const retry = useCallback(() => setAttempt((n) => n + 1), []);
    return { organisms, organism, organismUnknown, slice, retry };
}

/** True once `active` has been true for `delayMs` without a break (the 300 ms placeholder rule). */
export function useAfterDelay(active: boolean, delayMs: number): boolean {
    const [late, setLate] = useState(false);
    useEffect(() => {
        if (!active) {
            setLate(false);
            return undefined;
        }
        const timer = setTimeout(() => setLate(true), delayMs);
        return () => clearTimeout(timer);
    }, [active, delayMs]);
    return late;
}
