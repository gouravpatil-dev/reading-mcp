/** How long a preview can still be confirmed. */
export const PREVIEW_TTL_MS = 10 * 60 * 1000;

/**
 * Enforces the confirm-before-write flow used by write tools like log_book.
 *
 * The server remembers each preview it returns. A confirmed call may write only if it
 * matches a remembered preview exactly, and each preview allows one write. Without this,
 * a client could send `confirm: true` on its first call and skip the preview entirely.
 */
export class PreviewGate {
  private readonly pending = new Map<string, number>();

  constructor(
    private readonly ttlMs: number = PREVIEW_TTL_MS,
    private readonly now: () => number = Date.now
  ) {}

  /** Remember that these exact values were previewed. */
  recordPreview(values: readonly unknown[]): void {
    this.dropExpired();
    this.pending.set(JSON.stringify(values), this.now() + this.ttlMs);
  }

  /** Use up the matching preview. Returns false if there is none, or it has expired. */
  consumePreview(values: readonly unknown[]): boolean {
    this.dropExpired();
    return this.pending.delete(JSON.stringify(values));
  }

  private dropExpired(): void {
    const now = this.now();
    for (const [key, expiresAt] of this.pending) {
      if (expiresAt <= now) this.pending.delete(key);
    }
  }
}

/** Narrow an unknown catch value down to a readable error message. */
export function errorMessage(err: unknown): string {
  return err instanceof Error ? err.message : String(err);
}
