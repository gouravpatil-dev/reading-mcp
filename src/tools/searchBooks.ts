import { z } from 'zod';
import { db } from '../db';
import { errorMessage } from '../approval';

export const searchBooksInputShape = {
  genre: z.string().optional().describe('Filter to books in this genre.'),
  from_date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).optional().describe('Only books finished on or after this date, format YYYY-MM-DD.'),
  to_date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).optional().describe('Only books finished on or before this date, format YYYY-MM-DD.'),
};

interface BookRow {
  id: number;
  date_finished: string;
  title: string;
  pages: number;
  genre: string;
}

export async function searchBooksHandler({
  genre,
  from_date,
  to_date,
}: {
  genre?: string;
  from_date?: string;
  to_date?: string;
}) {
  try {
    let query = 'SELECT * FROM books WHERE 1 = 1';
    const params: Record<string, string> = {};

    if (genre) {
      query += ' AND genre = @genre';
      params.genre = genre;
    }
    if (from_date) {
      query += ' AND date_finished >= @from_date';
      params.from_date = from_date;
    }
    if (to_date) {
      query += ' AND date_finished <= @to_date';
      params.to_date = to_date;
    }
    query += ' ORDER BY date_finished';

    const rows = db.prepare(query).all(params) as BookRow[];

    if (rows.length === 0) {
      return { content: [{ type: 'text' as const, text: 'No books match the specified criteria.' }] };
    }

    const lines = rows.map(
      (row) => `${row.date_finished} | ${row.title} | ${row.pages}pp | ${row.genre}`
    );

    return { content: [{ type: 'text' as const, text: `Matching Books:\n${lines.join('\n')}` }] };
  } catch (err) {
    return {
      content: [{ type: 'text' as const, text: `Error searching books: ${errorMessage(err)}` }],
      isError: true,
    };
  }
}
