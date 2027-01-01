import Database from 'better-sqlite3';
import fs from 'fs';
import path from 'path';

import type { NewBook } from './books';

const DB_PATH = path.resolve(process.env.READING_DB_PATH || path.join(__dirname, '../data/reading.db'));

fs.mkdirSync(path.dirname(DB_PATH), { recursive: true });

export const db = new Database(DB_PATH);

const SEED_DATA: NewBook[] = [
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

export function insertBook(book: NewBook): number | bigint {
  return db
    .prepare(
      `INSERT INTO books (date_finished, title, pages, genre) VALUES (@date_finished, @title, @pages, @genre)`
    )
    .run(book).lastInsertRowid;
}

export function initializeDB(): void {
  const tableExists = db
    .prepare(`SELECT name FROM sqlite_master WHERE type = 'table' AND name = 'books'`)
    .get();

  if (tableExists) {
    console.error('[reading-mcp] Database already initialized');
    return;
  }

  const books = process.env.READING_SAMPLE_DATA === 'off' ? [] : SEED_DATA;

  db.transaction(() => {
    db.exec(`
      CREATE TABLE books (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        date_finished TEXT NOT NULL,
        title TEXT NOT NULL,
        pages INTEGER NOT NULL,
        genre TEXT NOT NULL
      )
    `);
    books.forEach(insertBook);
  })();

  console.error(`[reading-mcp] Database created with ${books.length} sample books`);
}
