# Cahos Catch

Cahos Catch turns a pasted meeting transcript and optional TL;DR action items into a structured, locally stored record: categorized topics, questions, plans, decisions, action items, rich people/timing metadata, urgency flags, and citations back to the source.

It is a single-tenant, local-first app. There is no authentication, audio capture, transcription, embedding, or background queue.

## Stack

- Next.js 16 App Router, React 19, TypeScript, Tailwind CSS 4
- SQLite through `better-sqlite3` and Drizzle ORM
- DeepSeek through the OpenAI SDK (`https://api.deepseek.com`, model `deepseek-chat`)
- Zod for input and model-output validation
- Vitest and React Testing Library for tests

Node.js 22 or newer is required by the current SQLite binding.

## Run it locally

```bash
npm install
npm run dev
```

Open <http://localhost:3000>. The Dashboard at `/` lists every extracted item from ready meetings, with a switch for categories, Action items, and Urges.

Go to **Settings** to save a DeepSeek API key. A key saved there is stored locally and used for extraction and for the AI cleanup of existing records.

The key is only required when extracting a new meeting, retrying one, or classifying/enriching existing records. Reading the Dashboard, meetings, topics, and the existing record works without it. Setting `DEEPSEEK_API_KEY` in `.env.local` remains supported as a server-environment fallback.

On the first request, the server creates `data/meetings.db` and applies the migrations in `drizzle/`. The data directory, database files, and `.env.local` are gitignored. `npm run db:migrate` applies the same migrations explicitly.

### Upgrading an existing database

SQL migrations add the category tables, canonical topic category fields, item metadata columns, and urgency fields. They cannot call the model. After migrating a database created before this feature, run:

```bash
npm run db:backfill
```

This classifies fallback topics and fills missing people, timing, and urgency details on existing items from the stored transcript and TL;DR. It preserves existing owners, due dates, text, citations, IDs, manual category choices, and manual urgency flags. It is safe to rerun; classifications already made by AI or by hand, and items already enriched, are skipped. Use the same DeepSeek key as extraction. The cleanup can also be started from **Settings → Categories**; the API endpoint is `POST /api/categories/classify`.

If the key is missing or the provider fails, the app still opens and the affected fields show “Not stated.” Retry after fixing the configuration. `npm run db:upgrade` runs the SQL migration and AI cleanup together.

### Environment

| Variable | Required | Purpose |
| --- | --- | --- |
| `DEEPSEEK_API_KEY` | No | Optional server-side fallback when no key is saved in Settings |
| `DATABASE_PATH` | No | SQLite path; relative paths resolve from the project root. Defaults to `data/meetings.db` |

The provider base URL and model are fixed in `lib/meetings/extractor.ts` and are not browser-configurable.

## DeepSeek credential

Open `/settings` to add, replace, or remove the DeepSeek API key. Resolution order is:

1. The key saved in Settings.
2. `DEEPSEEK_API_KEY` from the server environment.
3. No key, which disables extraction with a configuration error.

The API never returns a saved key to the browser. Settings shows only whether a key is configured, which source is active, and when the saved key was last updated. A saved key takes effect on the next extraction without restarting the server. Removing it reveals the environment fallback again if one exists.

The saved key is stored in the local SQLite database in plaintext. It is not separately encrypted, and the app has no login. Protect the database file and do not expose the app publicly. Saving a key does not validate it against DeepSeek; an invalid key surfaces as a failed extraction or cleanup.

## What happens when a meeting is added

1. The API validates the input. Only the transcript is required; title, date, and TL;DR action items are optional.
2. The input is saved as a meeting with status `processing`.
3. DeepSeek receives the transcript, the TL;DR action items, a reference date, and the current category list. The prompt treats the source text as data rather than instructions.
4. Every topic gets one category ID from that list. Every item gets `saidBy`, `owner` (shown as “Responsible”), `dueDate`, `involvedPeople`, and an `urgent` flag, using only facts supported by the source. Missing values remain empty and display as “Not stated.”
5. The response is parsed as JSON, checked against the extraction contract, and checked against the original text. Every question, plan, decision, and action needs at least one citation whose quote appears in its named source. A quote must be contiguous source text, not a paraphrase.
6. One correction call is allowed for malformed output or failed validation. Transport and provider errors do not get a correction call.
7. Canonical topics and all extracted items are written in one SQLite transaction, and the meeting becomes `ready`.

Canonical category rules:

- A manual category choice always wins and is never overwritten by later extraction or cleanup.
- A topic already categorized by AI keeps its category across meetings.
- A topic still on the fallback can be upgraded later when an extraction supplies a valid category.
- An unknown category ID becomes the protected Uncategorized fallback rather than failing the meeting.

The model output includes `owner` for every item type so questions and decisions can have a responsible person too. Older plan `timeframe` values were migrated into the shared due date field.

If the provider or validation fails, the meeting becomes `failed`, its original input remains available, and no extracted rows are kept. A failed or stalled extraction can be retried; retry is claimed atomically, and a successful retry replaces the extracted rows transactionally. Ready meetings are not re-extracted through the current API.

Each extraction attempt makes at most two provider requests, each with a bounded timeout. An extraction left in `processing` beyond that window is eligible for recovery.

## Dashboard and categories

`/` is the Dashboard. It shows every extracted item from ready meetings in one newest-meeting-first list; within a meeting, items are ordered by category, topic, item type, and extraction position. It is not a category overview: there are no category cards and no separate category, Action items, or Urges pages.

The single switch at the top filters that same list:

- **All items**
- Domain categories that have items, with per-category item counts (plus Uncategorized when it has items)
- **Action items**
- **Urges** — every item with the per-item urgency flag

Categories with no items stay out of the switch until they have content, but remain visible in **Settings → Categories**. The filter is addressable as `/?show=<category-slug>`, `/?show=action-items`, or `/?show=urges`; an unknown value falls back to All items. A direct link to an empty category shows its empty state.

Every item card shows its type, category, meeting and topic links, text, **Said by**, **Responsible**, **Due**, **Involved**, citations, an urgency toggle, and **Related context** when it belongs to a topic. The same metadata renderer is used on meeting pages, topic history, and the related-context drawer.

The category manager at `/settings/categories` can add, rename, describe, reorder, and delete categories. Categories with topics cannot be deleted. Uncategorized is the protected fallback and stays last. Topic pages have a category picker for a manual override. Urgency can be toggled on any item; doing so marks it as manual.

Category slugs are immutable, so renaming a category changes labels without breaking links. Category colors are presentational and stable by category ID; they are not configurable.

## Related context

Each topic item has a **Related context** action that opens an accessible right-side drawer for the same canonical topic across meetings. It splits the thread into **Earlier**, **This meeting**, and **Later**, shows the topic summary and each meeting's same-topic items with their metadata, highlights the current item, and links to the meeting and full topic history. Empty earlier/later sections have explicit placeholders.

Relatedness is same canonical topic only. Differently named but semantically similar topics are not joined, and there is no embedding layer. Items with no topic have no Related context action.

## Topic history

Cross-meeting history is grouped by a deterministic slug generated from the topic name. Case, spacing, punctuation, and accented variants normalize to the same slug; non-Latin letters and numbers are preserved. Topic display names use the first spelling seen. Topic history now also shows the topic's shared category, its same-topic items, rich metadata, urgency, and Related context.

Grouping is deliberately lexical. “Launch planning” and “Launch strategy” are different topics.

Items with no topic remain visible on the meeting page under “Other items” and on the Dashboard under Uncategorized, but are not added to a topic timeline.

## Pages and API

Pages:

- `/` — Dashboard: all items with the category switch, Action items, and Urges
- `/meetings` — meeting library
- `/meetings/new` — ingestion form
- `/meetings/[id]` — source material, grouped extraction, failure state, and retry
- `/settings` — configure or remove the saved DeepSeek key
- `/settings/categories` — category manager and AI cleanup
- `/topics` — canonical topic index
- `/topics/[slug]` — chronological topic history, category picker, and related items

JSON endpoints:

| Method | Route | Result |
| --- | --- | --- |
| `GET` | `/api/meetings` | Meeting summaries |
| `POST` | `/api/meetings` | Create and extract; `201` on success |
| `GET` | `/api/meetings/:id` | Meeting detail |
| `POST` | `/api/meetings/:id/retry` | Retry an eligible failed or stale meeting |
| `GET` | `/api/settings/deepseek` | Whether a key is configured and its source; never the key |
| `PUT` | `/api/settings/deepseek` | Save or replace the DeepSeek key |
| `DELETE` | `/api/settings/deepseek` | Remove the saved key, falling back to the environment |
| `GET` | `/api/topics` | Topic summaries, categories, and meeting counts |
| `GET` | `/api/topics/:slug` | Cross-meeting topic history with item metadata and category |
| `PATCH` | `/api/topics/:slug` | Set a topic's category manually |
| `GET` | `/api/categories` | Categories with topic usage counts |
| `POST` | `/api/categories` | Add a category |
| `PATCH` | `/api/categories/:id` | Rename or describe a category |
| `DELETE` | `/api/categories/:id` | Delete an unused category |
| `PUT` | `/api/categories/order` | Save the editable category order |
| `POST` | `/api/categories/classify` | Classify fallback topics and enrich existing items |
| `PATCH` | `/api/items/:type/:id` | Toggle urgency; `type` is `question`, `plan`, `decision`, or `action` |

Errors use this envelope:

```json
{
  "error": {
    "code": "EXTRACTION_FAILED",
    "message": "A safe, user-facing message",
    "fields": {}
  },
  "meetingId": 12
}
```

Invalid input returns `400`, unknown records `404`, ineligible retries and category conflicts `409`, upstream extraction or cleanup failures `502`, and missing server configuration `503`.

When extraction fails during submission, the browser navigation still opens the saved meeting so the original text is never discarded.

## Project notes

- `lib/db/schema.ts` is the schema source of truth. Run `npm run db:generate` after changing it and commit the generated migration. SQLite cannot call DeepSeek in a migration; upgrade-time enrichment is a separate, rerunnable step.
- `lib/meetings/contracts.ts` contains input and extraction validation. Changing the model contract requires updating the prompt, validation schema, persistence, read models, and UI together.
- `lib/meetings/read.ts` is the read layer, including the unbounded Dashboard read and switch counts. Server pages and GET handlers call `await io()` before reading so synchronous `better-sqlite3` work is per-request rather than performed while prerendering.
- `lib/categories/` owns the category taxonomy, manual overrides, AI classification/enrichment, and HTTP error mapping. `lib/categories/tone.ts` contains presentational tone classes.
- `lib/meetings/settings.ts` owns credential resolution and storage. `lib/meetings/configured-extractor.ts` turns that configuration into the server-side extractor used by the meeting routes and cleanup.
- This project has `cacheComponents` and `partialPrefetching` enabled. That mode requires the Node.js runtime and forbids `runtime`, `dynamic`, `revalidate`, and `fetchCache` route segment exports. Cache Components already guarantees Node.js, so route handlers should not add those exports. Database-backed page content is placed inside Suspense boundaries; the Dashboard waits for `searchParams` inside its Suspense boundary so the static shell can prerender.
- The SQLite client is lazy. Importing a page or building the app should not open or create the database.
- Secrets are read only in server modules. The browser sends the transcript to the app's own API route, not directly to DeepSeek.

## Tests and checks

```bash
npm test
npm run typecheck
npm run lint
npm run build
```

Tests use temporary migrated databases and fake model responses. The suite covers normalization, schema and grounding checks, correction-call limits, transactional persistence, category persistence precedence and CRUD, AI backfill classification/enrichment and rerun safety, retry claims, credential precedence and storage, settings/status views, read-model aggregation, Dashboard filtering/ordering/counts, related-context drawer splitting and empty states, presentation components, and form behavior. No automated test calls the live DeepSeek API.

To exercise the live model, save a key in Settings (or set `DEEPSEEK_API_KEY`) and submit a meeting in the UI. If the native `better-sqlite3` install fails on a machine, run `npm rebuild better-sqlite3`.

## Known scope limits

- The app is unauthenticated. Run it locally; do not expose it as a public multi-user service without adding access control.
- The saved DeepSeek key is stored unencrypted in the local SQLite database. Anyone with access to this app or its database can use or replace it.
- Transcripts and TL;DR action items are sent to DeepSeek for extraction and cleanup. Extracted text, people, dates, categories, urgency flags, and citations are advisory; verify important details against the original transcript.
- Said by, Responsible, Due, and Involved support “Not stated” but cannot be edited manually; category and urgency are the manual overrides.
- There is no editing or deletion of meetings, search, pagination, re-extraction of ready meetings, action-completion status, category merging, speaker management, audio upload, or automatic polling for a processing meeting.
- Citation speaker and timestamp metadata are not independently verified; citation quotes are.
- Topic grouping and Related context do not resolve synonyms or translations.
- The AI cleanup fills missing metadata and urgency only; it never replaces existing item text, citations, IDs, or established owners and due dates.
