import { z } from 'zod';
import { db } from '../db';
import { errorMessage } from '../approval';

// Raw shape (not a wrapped z.object) — this is what registerTool's inputSchema expects.
export const getSummaryInputShape = {
  month: z.string().regex(/^\d{4}-(0[1-9]|1[0-2])$/).optional().describe('Filter to books finished in one month, format YYYY-MM. Omit to summarize everything.'),
};

interface GenreRow {
  genre: string;
  count: number;
  total_pages: number;
}

export async function getSummaryHandler({ month }: { month?: string }) {
  try {
    let query = `SELECT genre, COUNT(*) as count, SUM(pages) as total_pages FROM books`;
    const params: Record<string, string> = {};

    if (month) {
      query += ` WHERE date_finished LIKE @month || '-%'`;
      params.month = month;
    }
    query += ` GROUP BY genre ORDER BY genre`;

    const rows = db.prepare(query).all(params) as GenreRow[];
    const totalBooks = rows.reduce((sum, row) => sum + row.count, 0);
    const totalPages = rows.reduce((sum, row) => sum + row.total_pages, 0);

    let text = `Reading Summary${month ? ` for ${month}` : ''}:\n\n`;
    if (rows.length === 0) {
      text += 'No books found for the specified period.';
    } else {
      text += 'By Genre:\n';
      for (const row of rows) {
        text += `  ${row.genre}: ${row.count} book${row.count === 1 ? '' : 's'}, ${row.total_pages} pages\n`;
      }
      text += `\nTotal: ${totalBooks} book${totalBooks === 1 ? '' : 's'}, ${totalPages} pages`;
    }

    return { content: [{ type: 'text' as const, text }] };
  } catch (err) {
    return {
      content: [{ type: 'text' as const, text: `Error generating summary: ${errorMessage(err)}` }],
      isError: true,
    };
  }
}
