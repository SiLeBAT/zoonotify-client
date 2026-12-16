/**
 * Keeps loaded values in memory and shares one in-flight request between callers. A failed load
 * is forgotten, so "Erneut versuchen" really asks again. Nothing here is aborted: a caller that
 * lost interest (newer organism choice) just ignores the answer, and the answer stays cached for
 * when the visitor comes back.
 */
export class LoadCache<T> {
    private readonly entries = new Map<string, Promise<T>>();

    get(key: string, load: () => Promise<T>): Promise<T> {
        const hit = this.entries.get(key);
        if (hit) return hit;
        const pending = load();
        this.entries.set(key, pending);
        pending.catch(() => {
            if (this.entries.get(key) === pending) this.entries.delete(key);
        });
        return pending;
    }

    has(key: string): boolean {
        return this.entries.has(key);
    }

    clear(): void {
        this.entries.clear();
    }
}
