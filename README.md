# Folio

[Open the live demo](https://folio-siby.vercel.app)

A Vue 3 notebook with rich text, checklists and automatic saving. If you edit the same note in two tabs, Folio lets you keep both versions. You can also search by meaning when you remember an idea but forget the words you used.

![Folio’s desktop editor showing a Kyoto itinerary and packing checklist](docs/editor.png)

## Run locally

Use Node.js 24 and npm. The local app needs no API keys or database setup.

```sh
npm ci
npm run dev
```

Open [Folio on localhost](http://localhost:3000). Express creates a local SQLite file on first use. Each browser profile gets eight sample notes and a workspace cookie. Keep that cookie to reopen your notes.

For a production build, run `npm run build` followed by `npm start`. Alternatively, run `docker compose up --build` on port 3000. Compose stores the database in a named volume.

## Try it

1. **Write and restore.** Press Ctrl/⌘ + Enter to create a note. Add a checklist, wait for **Saved** and refresh. Move the note to Trash, confirm the action and restore it. Permanent deletion is available only in Trash.
2. **Try a conflicting edit.** Open the same note in two tabs. Save a change in the first tab, then edit the second. Choose **Save a copy**. Both versions appear in the second tab.
3. **Search by meaning.** In All notes, search for `Japanese vacation`. The sample notes have no exact match. Click the sparkle icon to find **A weekend in Kyoto**.

### Search and mobile views

Searching for “Japanese vacation” finds the Kyoto itinerary even though neither word appears in the note.

![On-device search in dark mode with the Kyoto itinerary ranked first](docs/search.png)

On a phone, tap a note to open the editor. The back arrow returns to the list.

<p align="center">
  <img src="docs/mobile-list.png" width="34%" alt="Folio note list on a phone">
  &nbsp;&nbsp;
  <img src="docs/mobile-editor.png" width="34%" alt="The Kyoto checklist open in the mobile editor">
</p>

## Development Process

I used ChatGPT and Codex for implementation, debugging, tests and documentation. The prompts below are paraphrased from the development conversation.

### 1. Recovering drafts after a failed save

**Prompt** — Fix the data-loss cases from the review while keeping autosave simple.

The first implementation checked the server revision on every update. That prevented one successful save from overwriting another, but both tabs still wrote their unsaved edits to the same local key. When both requests failed, only the second draft survived.

I chose a separate draft key for each tab. Folio now checks the draft’s original revision during recovery and offers a copy if the server version has changed. The [recovery tests](tests/recovery.js) close both tabs after failed writes, reopen the workspace and verify that both edits survive another reload.

### 2. Keeping search optional

**Prompt** — Add semantic search if the core notebook still works without it. Keep it free to run.

The suggested approach used MiniLM in a browser worker. The first build failed to load an ONNX runtime module. The build now copies that module and its WebAssembly binary from the installed dependency.

The model and runtime add about 34 MB on first use, so Folio loads them only when someone enables semantic search and enters a query. Exact matches stay first. The [search tests](tests/edge.js) check four paraphrases and block the model download to verify that keyword search still works.

### 3. Showing when a save is actually pending

**Prompt** — Fix the frozen loading icon and give the interface subtle motion.

The first editor swapped the cloud icon for a loader during a save, but the loader stayed still. I kept the text label, animated only the pending icon and added short transitions to menus, dialogs and button presses. These effects respect the browser’s reduced-motion preference.

A [browser test](tests/browser.js) holds an update request open and checks that the icon rotates. It then enables reduced motion, checks that **Saving…** stays readable and releases the request to verify that the spinner disappears.

### 4. Fixing a production startup failure

Local tests passed, but the first Vercel deployment returned HTTP 500 when loading notes. The serverless runtime could not load the ES module used by the HTML sanitizer. Switching to Node 24 alone did not fix it. The npm `prepare` script now bundles the sanitizer and its dependencies into a single CommonJS file during installation. This keeps the same sanitization rules in production and local tests.

## Architecture and limits

- **Editor.** Vue and Tiptap handle formatting. [The save queue](src/notes.js) waits 600 ms after typing and sends one update at a time. The editor keeps its own title text so an autosave cannot remove a space while someone is typing.
- **Storage.** Express validates requests with Zod, sanitizes note HTML and uses parameterized SQL. SQLite stores a revision for each note. The server accepts an update only if the revision still matches.
- **Recovery.** Existing notes can be edited during a temporary outage. Creating notes and reloading require a connection. If browser storage is blocked, unsent edits cannot survive closing the tab. Clearing the workspace cookie removes access to that workspace. Use sample data for the demo.
- **Search.** Keyword search covers the full title, notebook and body. [Semantic search](src/semantic.worker.js) compares up to 256 tokens from the first 1,800 characters of the title and body. It can miss relevant notes. Queries and embeddings stay in the browser. Note edits still synchronize with the server. [Model attribution and licenses](public/model/NOTICE.txt) are included.

## REST API

Start with `GET /api/notes` and retain the workspace cookie. Send JSON for writes.

| Method | Route | Operation |
| --- | --- | --- |
| GET | `/api/notes` | List notes, including Trash |
| GET | `/api/notes/:id` | Read one note |
| POST | `/api/notes` | Create a note |
| PUT | `/api/notes/:id` | Update, move to Trash or restore |
| DELETE | `/api/notes/:id` | Permanently delete a trashed note |

Example POST body

```json
{"title":"Weekend plan","content":"<p>Pack a camera.</p>","notebook":"Travel","pinned":false,"cover":"hills"}
```

For PUT, include the current numeric `version` and a boolean `trashed`. DELETE takes only `version`. Stale writes return HTTP 409. Titles allow 160 characters, notebook names 32 and formatted bodies 60,000 UTF-16 units including markup.

## Tests

```sh
npm test
npm run build
npx playwright install chromium
npm run e2e
```

The API tests use isolated databases, including a file-backed restart test. Playwright runs the built app with a temporary Express server. Set `CHROME_PATH` to use an existing Chromium executable.

## Deployment configuration

The local server uses `DB_URL`, defaulting to `file:folio.db`. The Vercel entry point in [api/index.js](api/index.js) connects to persistent storage using the server-side variables `TURSO_DATABASE_URL` and `TURSO_AUTH_TOKEN`. The frontend build outputs to `dist`. No credentials belong in the browser bundle.
