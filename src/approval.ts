export const PREVIEW_TTL_MS = 10 * 60 * 1000;

export class PreviewGate {
  private readonly pending = new Map<string, number>();

  constructor(
    private readonly ttlMs: number = PREVIEW_TTL_MS,
    private readonly now: () => number = Date.now
  ) {}

  recordPreview(values: readonly unknown[]): void {
    this.dropExpired();
    this.pending.set(JSON.stringify(values), this.now() + this.ttlMs);
  }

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

export function errorMessage(err: unknown): string {
  return err instanceof Error ? err.message : String(err);
}
