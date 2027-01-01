import { z } from 'zod';
import { PreviewGate } from '../approval';
import { bookDetails, genreSchema, titleSchema, type Book, type NewBook } from '../books';
import { db, insertBook } from '../db';
import { errorMessage, errorResult, textResult } from '../results';

const previews = new PreviewGate();

export const logBookInputShape = {
  date_finished: z.iso.date().describe('Date the book was finished, format YYYY-MM-DD.'),
  title: titleSchema.describe('The book title.'),
  pages: z.number().int().positive().describe('Number of pages, a whole number greater than 0.'),
  genre: genreSchema.describe('Genre, e.g. Technical, Sci-Fi, Fantasy, Non-Fiction.'),
  confirm: z
    .boolean()
    .default(false)
    .describe(
      'Set to true to save a book that was already previewed with the same values. Leave false (the default) to get that preview without writing anything.'
    ),
};

function alreadyLoggedNote(title: string): string {
  const existing = db
    .prepare('SELECT * FROM books WHERE title = ? COLLATE NOCASE ORDER BY date_finished DESC, id DESC')
    .get(title) as Book | undefined;

  return existing
    ? `Note: "${existing.title}" is already in the log, finished on ${existing.date_finished}. Saving adds a second entry.\n\n`
    : '';
}

export async function logBookHandler({ confirm, ...book }: NewBook & { confirm: boolean }) {
  const values = [book.date_finished, book.title, book.pages, book.genre];
  const details = bookDetails(book);

  try {
    if (!confirm) {
      const note = alreadyLoggedNote(book.title);
      previews.recordPreview(values);
      return textResult(
        `Preview of book to be logged (nothing has been saved yet):\n${details}\n\n${note}` +
          `Show this to the user. Once they approve, call this tool again with the same values and confirm: true.`
      );
    }

    if (!previews.consumePreview(values)) {
      return errorResult(
        `Nothing was saved: there is no current preview for these exact values.\n` +
          `Call this tool without confirm to get a preview, show it to the user, then confirm it.`
      );
    }

    return textResult(`Book successfully saved!\nID: ${insertBook(book)}\n${details}`);
  } catch (err) {
    return errorResult(`Error logging book: ${errorMessage(err)}`);
  }
}
