import { z } from 'zod';
import { bookLine, genreSchema, titleSchema, type Book } from '../books';
import { db } from '../db';
import { errorMessage, errorResult, textResult } from '../results';

export const searchBooksInputShape = {
  title: titleSchema.optional().describe('Filter to books whose title contains this text, ignoring case.'),
  genre: genreSchema.optional().describe('Filter to books in this genre, ignoring case.'),
  from_date: z.iso.date().optional().describe('Only books finished on or after this date, format YYYY-MM-DD.'),
  to_date: z.iso.date().optional().describe('Only books finished on or before this date, format YYYY-MM-DD.'),
};

interface SearchBooksInput {
  title?: string;
  genre?: string;
  from_date?: string;
  to_date?: string;
}

export async function searchBooksHandler({ title, genre, from_date, to_date }: SearchBooksInput) {
  if (from_date && to_date && from_date > to_date) {
    return errorResult(`from_date (${from_date}) is after to_date (${to_date}). Swap them and try again.`);
  }

  try {
    const filters: string[] = [];
    const params: Record<string, string> = {};

    if (title) {
      filters.push('instr(lower(title), lower(@title)) > 0');
      params.title = title;
    }
    if (genre) {
      filters.push('genre = @genre COLLATE NOCASE');
      params.genre = genre;
    }
    if (from_date) {
      filters.push('date_finished >= @from_date');
      params.from_date = from_date;
    }
    if (to_date) {
      filters.push('date_finished <= @to_date');
      params.to_date = to_date;
    }

    const where = filters.length > 0 ? `WHERE ${filters.join(' AND ')}` : '';
    const books = db.prepare(`SELECT * FROM books ${where} ORDER BY date_finished, id`).all(params) as Book[];

    if (books.length === 0) return textResult('No books match the specified criteria.');
    return textResult(`Matching Books:\n${books.map(bookLine).join('\n')}`);
  } catch (err) {
    return errorResult(`Error searching books: ${errorMessage(err)}`);
  }
}
