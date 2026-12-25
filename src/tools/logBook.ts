import { z } from 'zod';
import { db } from '../db';
import { PreviewGate, errorMessage } from '../approval';

const previews = new PreviewGate();

export const logBookInputShape = {
  date_finished: z.iso.date().describe('Date the book was finished, format YYYY-MM-DD.'),
  title: z.string().min(1).describe('The book title.'),
  pages: z.number().int().positive().describe('Number of pages, a whole number greater than 0.'),
  genre: z.string().min(1).describe('Genre, e.g. Technical, Sci-Fi, Fantasy, Non-Fiction.'),
  confirm: z
    .boolean()
    .default(false)
    .describe(
      'Set to true to save a book that was already previewed with the same values. Leave false (the default) to get that preview without writing anything.'
    ),
};

interface LogBookInput {
  date_finished: string;
  title: string;
  pages: number;
  genre: string;
  confirm: boolean;
}

export async function logBookHandler(input: LogBookInput) {
  const { date_finished, title, pages, genre, confirm } = input;

  const values = [date_finished, title, pages, genre];
  const details =
    `Date finished: ${date_finished}\n` +
    `Title: ${title}\n` +
    `Pages: ${pages}\n` +
    `Genre: ${genre}`;

  if (!confirm) {
    previews.recordPreview(values);
    return {
      content: [
        {
          type: 'text' as const,
          text:
            `Preview of book to be logged (nothing has been saved yet):\n${details}\n\n` +
            `Show this to the user. Once they approve, call this tool again with the same values and confirm: true.`,
        },
      ],
    };
  }

  if (!previews.consumePreview(values)) {
    return {
      content: [
        {
          type: 'text' as const,
          text:
            `Nothing was saved: there is no current preview for these exact values.\n` +
            `Call this tool without confirm to get a preview, show it to the user, then confirm it.`,
        },
      ],
      isError: true,
    };
  }

  try {
    const insert = db.prepare(
      `INSERT INTO books (date_finished, title, pages, genre) VALUES (@date_finished, @title, @pages, @genre)`
    );
    const info = insert.run({ date_finished, title, pages, genre });

    return {
      content: [
        {
          type: 'text' as const,
          text:
            `Book successfully saved!\nID: ${info.lastInsertRowid}\n${details}`,
        },
      ],
    };
  } catch (err) {
    return {
      content: [{ type: 'text' as const, text: `Error saving book: ${errorMessage(err)}` }],
      isError: true,
    };
  }
}
