import { McpServer } from '@modelcontextprotocol/server';
import { StdioServerTransport } from '@modelcontextprotocol/server/stdio';

import { initializeDB } from './db';
import { registerBooksResource } from './resources/books';
import { getSummaryInputShape, getSummaryHandler } from './tools/getSummary';
import { searchBooksInputShape, searchBooksHandler } from './tools/searchBooks';
import { logBookInputShape, logBookHandler } from './tools/logBook';

async function main() {
  // Create the schema and seed sample data on first run (idempotent on later runs).
  initializeDB();

  const server = new McpServer({ name: 'reading-mcp', version: '1.0.0' });

  // Resource: read-only background context for the AI client.
  registerBooksResource(server);

  // Tools: actions the AI client can call.
  server.registerTool(
    'get_reading_summary',
    {
      title: 'Get reading summary',
      description:
        'Get a reading summary, optionally filtered to books finished in one month in YYYY-MM format. Omit month to summarize all recorded books.',
      inputSchema: getSummaryInputShape,
    },
    getSummaryHandler
  );

  server.registerTool(
    'search_books',
    {
      title: 'Search books',
      description:
        'Search recorded books, optionally filtered by genre and/or a date-finished range. Omit all filters to return everything.',
      inputSchema: searchBooksInputShape,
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
    },
    logBookHandler
  );

  const transport = new StdioServerTransport();
  await server.connect(transport);

  // Always log to stderr, never stdout — stdout is reserved for the MCP protocol stream.
  console.error('reading-mcp server running on stdio');
}

main().catch((err) => {
  console.error('Fatal error starting reading-mcp server:', err);
  process.exit(1);
});
