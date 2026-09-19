import { z } from 'zod';
import { db } from '../db';
import { handleConfirmation, errorMessage } from '../approval';

export const logBookInputShape = {
  date_finished: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).describe('Date the book was finished, format YYYY-MM-DD.'),
  title: z.string().min(1).describe('The book title.'),
  pages: z.number().positive().describe('Number of pages, must be greater than 0.'),
  genre: z.string().min(1).describe('Genre, e.g. Technical, Sci-Fi, Fantasy, Non-Fiction.'),
  confirm: z
    .boolean()
    .default(false)
    .describe(
      'Set to true to actually save the book. Leave false (the default) to preview what would be saved without writing anything.'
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

  const previewMessage =
    `Preview of book to be logged (nothing has been saved yet):\n` +
    `Date finished: ${date_finished}\n` +
    `Title: ${title}\n` +
    `Pages: ${pages}\n` +
    `Genre: ${genre}\n\n` +
    `To actually save this book, call this tool again with the same values and confirm: true.`;

  const preview = handleConfirmation(confirm, previewMessage);
  if (preview !== null) {
    return { content: [{ type: 'text' as const, text: preview }] };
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
            `Book successfully saved!\n` +
            `ID: ${info.lastInsertRowid}\n` +
            `Date finished: ${date_finished}\n` +
            `Title: ${title}\n` +
            `Pages: ${pages}\n` +
            `Genre: ${genre}`,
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
