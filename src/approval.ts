/**
 * Shared helper for the confirm-before-write flow used by write tools like log_book.
 *
 * If the input's `confirm` flag is not true, returns the given preview message and the
 * caller should return that to the AI client WITHOUT writing anything to the database.
 * If `confirm` is true, returns null, signaling the caller should proceed with the write.
 */
export function handleConfirmation(confirm: boolean, previewMessage: string): string | null {
  if (!confirm) {
    return previewMessage;
  }
  return null;
}

/** Narrow an unknown catch value down to a readable error message. */
export function errorMessage(err: unknown): string {
  return err instanceof Error ? err.message : String(err);
}
