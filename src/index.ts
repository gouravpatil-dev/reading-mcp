import { McpServer } from '@modelcontextprotocol/server';
import { StdioServerTransport } from '@modelcontextprotocol/server/stdio';

import { initializeDB } from './db';
import { registerBooksResource } from './resources/books';
import { getSummaryInputShape, getSummaryHandler } from './tools/getSummary';
import { searchBooksInputShape, searchBooksHandler } from './tools/searchBooks';
import { logBookInputShape, logBookHandler } from './tools/logBook';
import { deleteBookInputShape, deleteBookHandler } from './tools/deleteBook';

async function main() {
  initializeDB();

  const server = new McpServer({ name: 'reading-mcp', version: '1.1.0' });

  registerBooksResource(server);

  server.registerTool(
    'get_reading_summary',
    {
      title: 'Get reading summary',
      description:
        'Get a reading summary, optionally filtered to books finished in one month in YYYY-MM format. Omit month to summarize all recorded books.',
      inputSchema: getSummaryInputShape,
      annotations: { readOnlyHint: true, openWorldHint: false },
    },
    getSummaryHandler
  );

  server.registerTool(
    'search_books',
    {
      title: 'Search books',
      description:
        'Search recorded books, optionally filtered by title, genre and/or a date-finished range. Each result starts with its #id. Omit all filters to return everything.',
      inputSchema: searchBooksInputShape,
      annotations: { readOnlyHint: true, openWorldHint: false },
    },
    searchBooksHandler
  );

  server.registerTool(
    'log_book',
    {
      title: 'Log a finished book',
      description:
        'Log a book you finished reading. This is a two-step tool: calling it without confirm=true returns a preview of what will be saved without writing anything. Show the preview to the user, and once they approve, call it again with the same values and confirm=true to save the book. Confirming without a matching preview is refused.',
      inputSchema: logBookInputShape,
      annotations: { readOnlyHint: false, destructiveHint: false, idempotentHint: false, openWorldHint: false },
    },
    logBookHandler
  );

  server.registerTool(
    'delete_book',
    {
      title: 'Delete a book',
      description:
        'Delete one recorded book by its ID. This is a two-step tool: calling it without confirm=true returns a preview of the book without deleting anything. Show the preview to the user, and once they approve, call it again with the same id and confirm=true. Confirming without a matching preview is refused.',
      inputSchema: deleteBookInputShape,
      annotations: { readOnlyHint: false, destructiveHint: true, idempotentHint: false, openWorldHint: false },
    },
    deleteBookHandler
  );

  const transport = new StdioServerTransport();
  await server.connect(transport);

  // Stdout carries the MCP protocol, so a console.log anywhere in src/ would break the client.
  console.error('reading-mcp server running on stdio');
}

main().catch((err) => {
  console.error('Fatal error starting reading-mcp server:', err);
  process.exit(1);
});
