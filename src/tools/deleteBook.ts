import { z } from 'zod';
import { PreviewGate } from '../approval';
import { bookDetails, type Book } from '../books';
import { db } from '../db';
import { errorMessage, errorResult, textResult } from '../results';

const previews = new PreviewGate();

export const deleteBookInputShape = {
  id: z.number().int().positive().describe('ID of the book, shown as #id by search_books and books://all.'),
  confirm: z
    .boolean()
    .default(false)
    .describe(
      'Set to true to delete a book whose deletion was already previewed. Leave false (the default) to get that preview without deleting anything.'
    ),
};

export async function deleteBookHandler({ id, confirm }: { id: number; confirm: boolean }) {
  try {
    const book = db.prepare('SELECT * FROM books WHERE id = ?').get(id) as Book | undefined;
    if (!book) return errorResult(`No book has ID ${id}. Use search_books to find the right ID.`);

    const details = `ID: ${id}\n${bookDetails(book)}`;

    if (!confirm) {
      previews.recordPreview([id]);
      return textResult(
        `Preview of book to be deleted (nothing has been deleted yet):\n${details}\n\n` +
          `Show this to the user. Once they approve, call this tool again with the same id and confirm: true.`
      );
    }

    if (!previews.consumePreview([id])) {
      return errorResult(
        `Nothing was deleted: there is no current preview for this book.\n` +
          `Call this tool without confirm to get a preview, show it to the user, then confirm it.`
      );
    }

    db.prepare('DELETE FROM books WHERE id = ?').run(id);
    return textResult(`Book deleted.\n${details}`);
  } catch (err) {
    return errorResult(`Error deleting book: ${errorMessage(err)}`);
  }
}
