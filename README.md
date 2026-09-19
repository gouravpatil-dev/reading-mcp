# ReadingMCP

An MCP (Model Context Protocol) server that lets an AI client safely read and take
actions on a dataset — in this case, a personal reading log — through natural
conversation instead of a UI. The point of this project isn't the reading log
itself; it's the pattern: exposing tools an AI can call, background data it can
read, and a deliberate confirm-before-write safeguard on the one action that
modifies data. That pattern is the same whether the dataset behind it is a
reading list, a task board, or anything else — this project just needed one
concrete example to build it around.

This is a standalone demo project. It does not connect to any other existing
application, and the sample data below is entirely fictional.

## What it exposes

- **Resource** `books://all` — read-only background context: every recorded book
- **Tool** `get_reading_summary` — books/pages read, broken down by genre, optionally filtered to one month
- **Tool** `search_books` — filter recorded books by genre and/or a date range
- **Tool** `log_book` — log a finished book, gated behind an explicit confirmation step (see below)

## Setup

```bash
npm install
npm run build
```

## Connecting to Claude Desktop

Claude Desktop launches the **compiled** JavaScript, not the TypeScript source, so
run `npm run build` first. Then add this to your Claude Desktop config file
(`claude_desktop_config.json`):

```json
{
  "mcpServers": {
    "reading-mcp": {
      "command": "node",
      "args": ["/absolute/path/to/reading-mcp/dist/index.js"]
    }
  }
}
```

Replace `/absolute/path/to/reading-mcp` with wherever you actually cloned this
project, then fully restart Claude Desktop.

## Testing with MCP Inspector

Before wiring this into any client, it's worth checking it works in isolation
with the official Inspector:

```bash
npx @modelcontextprotocol/inspector node dist/index.js
```

This opens a local web UI. Click into the **Tools** tab and try:
- `get_reading_summary` with no arguments — should return a full genre breakdown
- `search_books` with `genre: "Fantasy"` — should return only fantasy books
- `log_book` with a date/title/pages/genre and `confirm` left unset — it should
  return a preview only, without saving. Call it again with the exact same
  values plus `confirm: true` and it should actually save this time.

Check the **Resources** tab and read `books://all` to see the full list.

## The human-in-the-loop design of `log_book`

`log_book` is deliberately a two-step tool rather than writing immediately.
Calling it without `confirm: true` returns a plain-text preview of exactly what
would be saved and does not touch the database at all. Only a second call with
the same values and `confirm: true` actually performs the write. This matters
because an AI model can misinterpret a request or fill in details you didn't
intend — for a tool that modifies data, requiring an explicit confirmed
follow-up call means a mistaken or ambiguous request surfaces as a preview for
a human to catch, rather than silently writing bad data. This same pattern is
what a real production MCP server would use for any action with a side effect —
sending a message, deleting a record, charging a card — not just this demo's
book-logging tool.

## Known Limitations

- **Single local SQLite file, single user.** This server is meant to be launched
  by one AI client on one machine at a time via stdio, not shared across multiple
  users or processes concurrently.
- **No authentication layer.** This is intentional, not an oversight — stdio
  transport is inherently local: the AI client launches this server as a
  subprocess on your own machine, it's never exposed over a network, so there's
  no remote caller to authenticate.
- **The seed data is entirely fictional**, generated for demonstration purposes only.

## Project structure

```
reading-mcp/
├── src/
│   ├── index.ts             # entry point: creates the server, registers everything, connects stdio
│   ├── db.ts                 # opens/creates the SQLite file, seeds sample data on first run
│   ├── resources/
│   │   └── books.ts          # read-only "books://all" resource
│   ├── tools/
│   │   ├── getSummary.ts     # read-only: reading summary by genre
│   │   ├── searchBooks.ts    # read-only: filter books by genre/date range
│   │   └── logBook.ts        # write tool, with the confirm-before-write flow above
│   └── approval.ts           # shared confirm-flow helper + safe error-message helper
└── data/
    └── reading.db            # created at runtime, gitignored
```
