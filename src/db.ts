import Database from 'better-sqlite3';
import fs from 'fs';
import path from 'path';

// READING_DB_PATH lets the tests and the demo use a throwaway database.
const DB_PATH = path.resolve(process.env.READING_DB_PATH || path.join(__dirname, '../data/reading.db'));

// SQLite creates the file but not its folder, and data/ is not in the repo.
fs.mkdirSync(path.dirname(DB_PATH), { recursive: true });

export const db = new Database(DB_PATH);

interface SeedBook {
  date_finished: string;
  title: string;
  pages: number;
  genre: string;
}

const SEED_DATA: SeedBook[] = [
  { date_finished: '2026-01-08', title: 'The Pragmatic Programmer', pages: 352, genre: 'Technical' },
  { date_finished: '2026-01-20', title: 'Project Hail Mary', pages: 496, genre: 'Sci-Fi' },
  { date_finished: '2026-01-28', title: 'Sapiens', pages: 443, genre: 'Non-Fiction' },
  { date_finished: '2026-02-03', title: 'Clean Code', pages: 464, genre: 'Technical' },
  { date_finished: '2026-02-14', title: 'The Hobbit', pages: 310, genre: 'Fantasy' },
  { date_finished: '2026-02-22', title: 'Educated', pages: 334, genre: 'Non-Fiction' },
  { date_finished: '2026-03-02', title: 'Dune', pages: 688, genre: 'Sci-Fi' },
  { date_finished: '2026-03-10', title: 'Atomic Habits', pages: 320, genre: 'Non-Fiction' },
  { date_finished: '2026-03-18', title: 'Designing Data-Intensive Applications', pages: 616, genre: 'Technical' },
  { date_finished: '2026-03-25', title: 'The Name of the Wind', pages: 662, genre: 'Fantasy' },
  { date_finished: '2026-03-29', title: 'Thinking, Fast and Slow', pages: 499, genre: 'Non-Fiction' },
];

// Creates the schema and seeds sample data on first run only. Safe to call on every
// startup — if the table already exists, this does nothing.
export function initializeDB(): void {
  const tableExists = db
    .prepare(`SELECT name FROM sqlite_master WHERE type = 'table' AND name = 'books'`)
    .get();

  if (tableExists) {
    // IMPORTANT: never use console.log() in this file or anywhere in an MCP stdio server.
    // Stdout is reserved for the JSON-RPC protocol stream itself — any stray console.log
    // output corrupts every message the client tries to parse. Always use console.error
    // (stderr) for diagnostic/status logging instead.
    console.error('[reading-mcp] Database already initialized');
    return;
  }

  db.exec(`
    CREATE TABLE books (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      date_finished TEXT NOT NULL,
      title TEXT NOT NULL,
      pages INTEGER NOT NULL,
      genre TEXT NOT NULL
    )
  `);

  const insert = db.prepare(
    `INSERT INTO books (date_finished, title, pages, genre) VALUES (@date_finished, @title, @pages, @genre)`
  );
  const insertMany = db.transaction((rows: SeedBook[]) => {
    for (const row of rows) insert.run(row);
  });
  insertMany(SEED_DATA);

  console.error(`[reading-mcp] Database seeded with ${SEED_DATA.length} sample books`);
}
