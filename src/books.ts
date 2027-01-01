import { z } from 'zod';

export interface NewBook {
  date_finished: string;
  title: string;
  pages: number;
  genre: string;
}

export interface Book extends NewBook {
  id: number;
}

export const genreSchema = z.string().trim().min(1);
export const titleSchema = z.string().trim().min(1);

export function bookLine(book: Book): string {
  return `#${book.id} | ${book.date_finished} | ${book.title} | ${book.pages}pp | ${book.genre}`;
}

export function bookDetails(book: NewBook): string {
  return (
    `Date finished: ${book.date_finished}\n` +
    `Title: ${book.title}\n` +
    `Pages: ${book.pages}\n` +
    `Genre: ${book.genre}`
  );
}
