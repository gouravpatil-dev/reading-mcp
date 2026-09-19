import type { McpServer } from '@modelcontextprotocol/server';
import { db } from '../db';
import { errorMessage } from '../approval';

interface BookRow {
  id: number;
  date_finished: string;
  title: string;
  pages: number;
  genre: string;
}

/**
 * Registers the books://all resource: read-only background context listing every
 * recorded book. This is a Resource, not a Tool — the AI client reads it for context
 * rather than "calling" it as an action.
 */
export function registerBooksResource(server: McpServer): void {
  server.registerResource(
    'all-books',
    'books://all',
    {
      title: 'All books',
      description: 'Every recorded book, one per line: date finished | title | pages | genre.',
    },
    async (uri) => {
      try {
        const rows = db.prepare('SELECT * FROM books ORDER BY date_finished').all() as BookRow[];

        const text =
          rows.length === 0
            ? 'No books recorded yet.'
            : `All Books:\n${rows
                .map((row) => `${row.date_finished} | ${row.title} | ${row.pages}pp | ${row.genre}`)
                .join('\n')}`;

        return { contents: [{ uri: uri.href, text }] };
      } catch (err) {
        return { contents: [{ uri: uri.href, text: `Error reading books: ${errorMessage(err)}` }] };
      }
    }
  );
}
