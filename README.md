# ReadingMCP

[![CI](https://github.com/gouravpatil-dev/reading-mcp/actions/workflows/ci.yml/badge.svg)](https://github.com/gouravpatil-dev/reading-mcp/actions/workflows/ci.yml)

An MCP (Model Context Protocol) server that lets an AI client read a dataset and
write to it safely. The server itself refuses any write that wasn't previewed first,
so the safeguard doesn't depend on the AI model following instructions.

![The server refuses an unpreviewed write, returns a preview, then saves the confirmed book](docs/confirm-flow.gif)

The dataset here is a small personal reading log, but the pattern is the point: tools
an AI can call, background data it can read, and a preview-then-confirm step on every
action that changes data. The same pattern would fit a task board or any other dataset.

This is a standalone demo project, and its sample data is entirely fictional.

## What it exposes

- **Resource** `books://all` — read-only background context: every recorded book
- **Tool** `get_reading_summary` — books/pages read, broken down by genre, optionally filtered to one month
- **Tool** `search_books` — filter recorded books by title, genre and/or a date range
- **Tool** `log_book` — log a finished book, gated behind an explicit confirmation step (see below)
- **Tool** `delete_book` — remove a book by its ID, behind the same confirmation step

Each tool also carries MCP annotations, so a client can tell which ones only read and
which one deletes.

## Setup

You need Node.js 22 or later.

```bash
git clone https://github.com/gouravpatil-dev/reading-mcp.git
cd reading-mcp
npm install
npm run build
```

To watch the confirm flow shown above without setting up an AI client, run
`npm run demo`. It uses a throwaway database.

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

### Options

Both are optional environment variables, set in an `"env"` block next to `"args"`:

| Variable | What it does |
| --- | --- |
| `READING_DB_PATH` | Where the SQLite file lives. Defaults to `data/reading.db` in this project. |
| `READING_SAMPLE_DATA` | Set to `off` to start with an empty log. It only matters when the database is first created. |

## Tests

```bash
npm test
```

The tests start the compiled server and talk to it over stdio, as an AI client would.
They cover every tool, the resource, the confirm rules and a first start with no
`data/` folder. GitHub Actions runs them on every pull request.

## Testing with MCP Inspector

Before wiring this into any client, it's worth checking it works in isolation
with the official Inspector:

```bash
npx @modelcontextprotocol/inspector node dist/index.js
```

This opens a local web UI. Click into the **Tools** tab and try:
- `get_reading_summary` with no arguments — should return a full genre breakdown
- `search_books` with `genre: "fantasy"` — should return only fantasy books
- `log_book` with a date/title/pages/genre and `confirm` left unset — it should
  return a preview only, without saving. Call it again with the exact same
  values plus `confirm: true` and it should actually save this time.

Check the **Resources** tab and read `books://all` to see the full list.

## The human-in-the-loop design of the write tools

`log_book` never writes on the first call:

1. Called without `confirm: true`, it returns a plain-text preview of exactly what
   would be saved, and doesn't touch the database.
2. Called again with the same values and `confirm: true`, it saves the book.

The server enforces this order. It remembers each preview and refuses a confirmation
that has no matching one, whose values have changed, or that comes more than ten
minutes later. Each preview allows one save, so a repeated call can't log a book twice.
If the title is already in the log, the preview says so.

This matters because an AI model can misread a request or fill in details you didn't
intend. A mistake shows up as a preview a person can catch, instead of as bad data.
`delete_book` works the same way: it shows the book first, and deletes it only after a
matching confirmation. The pattern suits any action with a side effect, such as sending
a message or charging a card.

## Known Limitations

- **Single local SQLite file, single user.** This server is meant to be launched
  by one AI client on one machine at a time via stdio, not shared across multiple
  users or processes concurrently.
- **No authentication layer.** This is intentional, not an oversight — stdio
  transport is inherently local: the AI client launches this server as a
  subprocess on your own machine, it's never exposed over a network, so there's
  no remote caller to authenticate.
- **The server can't tell who confirmed.** It guarantees that a preview came first, but
  not that a person read it. A client that calls tools without asking the user could
  still preview and confirm by itself, so keep tool approval turned on in your client.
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
│   │   ├── logBook.ts        # write tool, with the confirm-before-write flow above
│   │   └── deleteBook.ts     # write tool, with the same flow
│   ├── approval.ts           # preview gate behind the confirm flow
│   ├── books.ts              # book types, shared input rules and formatting
│   └── results.ts            # shared tool results and error messages
├── test/                     # end-to-end tests over stdio, plus preview expiry
├── scripts/
│   └── demo.ts               # plays the confirm flow (npm run demo)
└── data/
    └── reading.db            # created at runtime, gitignored
```

## License

[MIT](LICENSE)
