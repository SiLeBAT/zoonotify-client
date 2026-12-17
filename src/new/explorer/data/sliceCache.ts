/**
 * Keeps loaded values in memory and shares one in-flight request between callers. A failed load
 * is forgotten, so "Erneut versuchen" really asks again. Nothing here is aborted: a caller that
 * lost interest (newer organism choice) just ignores the answer, and the answer stays cached for
 * when the visitor comes back.
 */
export class LoadCache<T> {
    private readonly entries = new Map<string, Promise<T>>();

    private readonly values = new Map<string, T>();

    get(key: string, load: () => Promise<T>): Promise<T> {
        const hit = this.entries.get(key);
        if (hit) return hit;
        const self: { pending?: Promise<T> } = {};
        const pending = (async (): Promise<T> => {
            try {
                const value = await load();
                if (this.entries.get(key) === self.pending)
                    this.values.set(key, value);
                return value;
            } catch (error) {
                if (this.entries.get(key) === self.pending)
                    this.entries.delete(key);
                throw error;
            }
        })();
        self.pending = pending;
        this.entries.set(key, pending);
        return pending;
    }

    /** The resolved value, synchronously, or undefined (not loaded yet, or failed). */
    peek(key: string): T | undefined {
        return this.values.get(key);
    }

    has(key: string): boolean {
        return this.entries.has(key);
    }

    clear(): void {
        this.entries.clear();
        this.values.clear();
    }
}
