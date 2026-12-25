// Plays the log_book confirm flow against the real server, using a throwaway database.
// Run it with: npm run demo
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

import { Client } from '@modelcontextprotocol/client';
import { StdioClientTransport } from '@modelcontextprotocol/client/stdio';

const book = { date_finished: '2026-04-05', title: 'Piranesi', pages: 272, genre: 'Fantasy' };

async function main() {
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'reading-mcp-demo-'));
  const client = new Client({ name: 'reading-mcp-demo', version: '1.0.0' });

  async function step(heading: string, args: Record<string, unknown>) {
    const result = await client.callTool({ name: 'log_book', arguments: args });
    const text = (result.content as { text: string }[])[0].text;
    console.log(`\n# ${heading}\n> log_book ${JSON.stringify(args)}\n${text}`);
  }

  try {
    await client.connect(
      new StdioClientTransport({
        command: process.execPath,
        args: [path.resolve(__dirname, '../dist/index.js')],
        env: { READING_DB_PATH: path.join(tmpDir, 'reading.db') },
        stderr: 'ignore',
      })
    );
    await step('1. Confirming without a preview is refused', { ...book, confirm: true });
    await step('2. Asking for a preview saves nothing', book);
    await step('3. Confirming that preview saves the book', { ...book, confirm: true });
  } finally {
    await client.close();
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
