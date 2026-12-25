import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { afterEach, beforeEach, test } from 'node:test';

import { Client } from '@modelcontextprotocol/client';
import { StdioClientTransport } from '@modelcontextprotocol/client/stdio';

// These tests start the compiled server and talk to it over stdio, as an AI client would.
const ROOT = path.resolve(__dirname, '..');
const NEW_BOOK = { date_finished: '2026-04-05', title: 'Piranesi', pages: 272, genre: 'Fantasy' };

let tmpDir: string;
let client: Client;

async function connect(entry: string, env: Record<string, string> = {}): Promise<Client> {
  const c = new Client({ name: 'reading-mcp-tests', version: '1.0.0' });
  await c.connect(
    new StdioClientTransport({ command: process.execPath, args: [entry], env, stderr: 'ignore' })
  );
  return c;
}

async function call(name: string, args: Record<string, unknown> = {}) {
  const result = await client.callTool({ name, arguments: args });
  const text = (result.content as { type: string; text: string }[]).map((c) => c.text).join('\n');
  return { text, isError: result.isError === true };
}

async function allBooks(): Promise<string> {
  const { contents } = await client.readResource({ uri: 'books://all' });
  return (contents[0] as { text: string }).text;
}

beforeEach(async () => {
  tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'reading-mcp-'));
  client = await connect(path.join(ROOT, 'dist/index.js'), {
    READING_DB_PATH: path.join(tmpDir, 'reading.db'),
  });
});

afterEach(async () => {
  await client.close();
  fs.rmSync(tmpDir, { recursive: true, force: true });
});

test('starts from a fresh clone, where data/ does not exist', async () => {
  const clone = path.join(tmpDir, 'clone');
  fs.cpSync(path.join(ROOT, 'dist'), path.join(clone, 'dist'), { recursive: true });
  fs.symlinkSync(path.join(ROOT, 'node_modules'), path.join(clone, 'node_modules'), 'junction');

  const fresh = await connect(path.join(clone, 'dist/index.js'));
  await fresh.close();
  assert.ok(fs.existsSync(path.join(clone, 'data/reading.db')));
});

test('lists the three tools and the books resource', async () => {
  const { tools } = await client.listTools();
  assert.deepEqual(tools.map((t) => t.name).sort(), ['get_reading_summary', 'log_book', 'search_books']);
  const { resources } = await client.listResources();
  assert.deepEqual(resources.map((r) => r.uri), ['books://all']);
});

test('books://all returns every seeded book', async () => {
  const text = await allBooks();
  assert.equal(text.split('\n').length, 12); // heading + 11 books
  assert.match(text, /2026-03-02 \| Dune \| 688pp \| Sci-Fi/);
});

test('get_reading_summary totals all books, or one month', async () => {
  assert.match((await call('get_reading_summary')).text, /Total: 11 books, 5184 pages/);
  assert.match((await call('get_reading_summary', { month: '2026-01' })).text, /Total: 3 books, 1291 pages/);
  assert.match((await call('get_reading_summary', { month: '2025-01' })).text, /No books found/);
});

test('search_books filters by genre and by an inclusive date range', async () => {
  const fantasy = (await call('search_books', { genre: 'Fantasy' })).text;
  assert.match(fantasy, /The Hobbit/);
  assert.match(fantasy, /The Name of the Wind/);
  assert.equal(fantasy.split('\n').length, 3);

  const range = (await call('search_books', { from_date: '2026-02-03', to_date: '2026-02-14' })).text;
  assert.match(range, /Clean Code/);
  assert.match(range, /The Hobbit/);
  assert.equal(range.split('\n').length, 3);
});

test('log_book previews without saving, then saves once confirmed', async () => {
  const preview = await call('log_book', NEW_BOOK);
  assert.match(preview.text, /nothing has been saved yet/);
  assert.doesNotMatch(await allBooks(), /Piranesi/);

  const saved = await call('log_book', { ...NEW_BOOK, confirm: true });
  assert.equal(saved.isError, false);
  assert.match(await allBooks(), /2026-04-05 \| Piranesi \| 272pp \| Fantasy/);
});

test('log_book refuses a confirmation with no preview', async () => {
  const result = await call('log_book', { ...NEW_BOOK, confirm: true });
  assert.equal(result.isError, true);
  assert.match(result.text, /Nothing was saved/);
  assert.doesNotMatch(await allBooks(), /Piranesi/);
});

test('log_book refuses a confirmation whose values differ from the preview', async () => {
  await call('log_book', NEW_BOOK);
  const result = await call('log_book', { ...NEW_BOOK, pages: 999, confirm: true });
  assert.equal(result.isError, true);
  assert.doesNotMatch(await allBooks(), /Piranesi/);
});

test('one preview allows only one save', async () => {
  await call('log_book', NEW_BOOK);
  await call('log_book', { ...NEW_BOOK, confirm: true });
  const repeat = await call('log_book', { ...NEW_BOOK, confirm: true });
  assert.equal(repeat.isError, true);
  assert.equal((await allBooks()).match(/Piranesi/g)?.length, 1);
});

for (const [label, bad] of [
  ['an impossible date', { date_finished: '2026-02-30' }],
  ['a fractional page count', { pages: 1.5 }],
  ['zero pages', { pages: 0 }],
  ['an empty title', { title: '' }],
] as const) {
  test(`log_book rejects ${label}`, async () => {
    const result = await call('log_book', { ...NEW_BOOK, ...bad });
    assert.equal(result.isError, true);
    assert.doesNotMatch(result.text, /Preview of book/);
  });
}
