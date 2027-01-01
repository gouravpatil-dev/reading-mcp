import type { McpServer } from '@modelcontextprotocol/server';
import { bookLine, type Book } from '../books';
import { db } from '../db';

export function registerBooksResource(server: McpServer): void {
  server.registerResource(
    'all-books',
    'books://all',
    {
      title: 'All books',
      description: 'Every recorded book, one per line: #id | date finished | title | pages | genre.',
      mimeType: 'text/plain',
    },
    async (uri) => {
      const books = db.prepare('SELECT * FROM books ORDER BY date_finished, id').all() as Book[];
      const text =
        books.length === 0 ? 'No books recorded yet.' : `All Books:\n${books.map(bookLine).join('\n')}`;

      return { contents: [{ uri: uri.href, mimeType: 'text/plain', text }] };
    }
  );
}
