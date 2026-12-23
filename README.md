# Cahos Catch

Cahos Catch turns a pasted meeting transcript and optional TL;DR action items into a structured, locally stored record: categorized topics, questions, plans, decisions, action items, rich people/timing metadata, urgency flags, and citations back to the source.

It is a single-tenant, local-first app. There is no authentication, audio capture, transcription, embedding, or background queue. DeepSeek is also used after extraction to propose links between conversation threads.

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

Open <http://localhost:3000>. The Dashboard at `/` lists every extracted item from ready meetings, with a category/Urges switch and filters for item type, person name, and date.

Go to **Settings** to save a DeepSeek API key. A key saved there is stored locally and used for extraction and for the AI cleanup of existing records.

The key is only required when extracting a new meeting, retrying one, classifying/enriching existing records, or reconciling conversation links. Reading the Dashboard, meetings, topics, conversations, and the existing record works without it. Setting `DEEPSEEK_API_KEY` in `.env.local` remains supported as a server-environment fallback.

On the first request, the server creates `data/meetings.db` and applies the migrations in `drizzle/`. The data directory, database files, and `.env.local` are gitignored. `npm run db:migrate` applies the same migrations explicitly.

### Upgrading an existing database

SQL migrations add the category tables, canonical topic category fields, item metadata columns, and urgency fields. They cannot call the model. After migrating a database created before this feature, run:

```bash
npm run db:backfill
```

This classifies fallback topics and fills missing people, timing, and urgency details on existing items from the stored transcript and TL;DR. It preserves existing owners, due dates, text, citations, IDs, manual category choices, and manual urgency flags. It is safe to rerun; classifications already made by AI or by hand, and items already enriched, are skipped. Use the same DeepSeek key as extraction. The cleanup can also be started from **Settings → Categories**; the API endpoint is `POST /api/categories/classify`.

If the key is missing or the provider fails, the app still opens and the affected fields show “Not stated.” Retry after fixing the configuration. `npm run db:upgrade` runs the SQL migration and AI cleanup together.

### Conversation links

Topic history stays lexical and same-name only. A separate conversation layer groups differently named topics that continue the same subject across meetings. SQL migrations create one conversation for every existing topic; run:

```bash
npm run db:threads
```

This asks DeepSeek to link topics across meetings. High-confidence links are applied automatically; medium- and low-confidence links wait for review on the Conversations page. Each link is reversible, and the UI can also move, split, and rename conversations. New meetings run the same linking step automatically after extraction. A failed linking call does not fail the meeting; the reconciliation can be retried from Conversations.

### Knowledge base

DeepSeek distills durable knowledge — decisions, facts, policies, procedures, risks, and terms — from ready meetings and their extracted items. Every knowledge entry is stored as a draft with verbatim source quotes, speaker/timestamp attribution when the transcript identifies it, and a deterministic 0–100 evidence-confidence score with a visible breakdown. Run:

```bash
npm run db:knowledge
```

to distill all ready meetings. New meetings are distilled automatically after extraction. A distillation failure does not fail the meeting. On `/knowledge`, drafts are reviewed (approve, edit, merge, reject) before they are published, and the supporting speaker/timestamp can be corrected directly, writing the correction back to the underlying citation.

### Contradictions

DeepSeek compares statements within the same conversation (thread) that are attributed to the same person across different meetings and flags genuine contradictions. Run:

```bash
npm run db:contradictions
```

Each recorded contradiction stores both statements, their verbatim quotes, the meeting dates, the shared topic, the person, a confidence tier, and an explanation of how the two positions conflict. `/contradictions` lists them and lets you resolve, dismiss, or reopen each finding.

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
8. A separate matching pass compares the meeting's new topics with existing conversations. High-confidence links join the existing conversation; uncertain links become review suggestions. The meeting is already ready if this pass fails.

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

The switch at the top chooses the scope of that same list:

- **All items**
- Domain categories that have items, with per-category item counts (plus Uncategorized when it has items)
- **Urges** — every item with the per-item urgency flag

Under the switch, filters narrow the scope further:

- **Type** — All types, Action, Decision, Plan, and Question, with counts for the current scope, name, and date. Types with no matching items are hidden unless they are the active choice.
- **Name** — choose any person found in an item's Said by, Responsible, or Involved metadata. The selector lists every name found in ready items.
- **Date** — All dates, Today, Yesterday, 2 days ago, 3 days ago, 4 days ago, 5 days ago, or a custom calendar date. The date filter uses the date shown at the top of each row: the meeting date, or the creation date when the meeting is undated. Relative options are calculated against the current date.

Scope, type, name, and date combine. Changing any filter preserves the others. The URL carries the combined state as `show`, `type`, `name`, and `date`, for example `/?show=development&type=action&name=Utsab+Luitel&date=today` or `/?date=2026-12-18`. The old `?show=action-items` links still map to `?type=action`. Unknown scope values fall back to All items; unknown type, name, or date values are ignored. A direct link to an empty scope or date shows its empty state.

Categories with no items stay out of the switch until they have content, but remain visible in **Settings → Categories**.

The Dashboard uses a dense single-column list rather than a card grid. Each row has its type, category, meeting and topic links, text, and one inline information strip containing **Said by**, **Responsible**, **Due**, **Involved**, citations, source, an urgency action, a **Conversation** link, and **Related content** when it belongs to a topic. The same information strip is used on meeting pages and topic history. Items with no topic show **No conversation**.

The category manager at `/settings/categories` can add, rename, describe, reorder, and delete categories. Categories with topics cannot be deleted. Uncategorized is the protected fallback and stays last. Topic pages have a category picker for a manual override. Urgency can be toggled on any item; doing so marks it as manual.

Category slugs are immutable, so renaming a category changes labels without breaking links. Category colors are presentational and stable by category ID; they are not configurable.

## Related content

Each item inherits its conversation through its topic. The item strip links directly to that conversation chain; the item itself does not store a second conversation ID. **Related content** opens an accessible right-side drawer for the whole conversation across meetings: it splits the content into **Earlier**, **This meeting**, and **Later**, groups items by topic within each meeting, highlights the current item, and links to the meeting, each topic, the conversation chain, and the current topic's history. Empty earlier/later sections have explicit placeholders.

The drawer defaults to the whole conversation and offers a **This topic** switch when the conversation contains more than one topic. Conversations span categories without changing or merging the underlying topics. An item with no topic is not assigned a guessed conversation; it shows **No conversation** and has no related-content action.

## Topic history

Cross-meeting history is grouped by a deterministic slug generated from the topic name. Case, spacing, punctuation, and accented variants normalize to the same slug; non-Latin letters and numbers are preserved. Topic display names use the first spelling seen. Topic history now also shows the topic's shared category, its same-topic items, rich metadata, urgency, and the item-level conversation and related-content actions.

Grouping is deliberately lexical. “Launch planning” and “Launch strategy” are different topics.

## Conversations

`/threads` lists conversation chains. A chain is a separate long-running conversation that can contain multiple topics, so differently named versions of the same discussion can be followed together. Each chain lists every ready meeting from its first recorded occurrence, including meetings with **No recorded discussion**, and shows processing or failed meetings as **Not analyzed**. A meeting is never treated as silent when it has not been analyzed.

For each discussion the chain shows the meeting date, topic summary, extracted items, and their citations, speakers (when the source recorded them), and in-meeting timestamps. The summary counts discussions, gaps, resumptions, and the current quiet streak. A date with no stated meeting date is labelled as added and used only for ordering.

The meetings page includes a **Set date** / **Edit date** control. Relative labels such as “today” and “5 days ago” are based on the resolved meeting date. If a meeting is undated, the chain labels the fallback date rather than claiming it as the meeting date.

To distinguish speakers, the extraction prompt asks for an explicit speaker only when the transcript identifies one. A deterministic fallback fills a missing citation speaker and timestamp only from speaker-labelled transcript lines and only when the quote identifies one speaker. A transcript without labels leaves speaker attribution as “Not stated”; it is never inferred from ownership.

Items with no topic remain visible on the meeting page under “Other items” and on the Dashboard under Uncategorized, but are not added to a topic timeline.

## Pages and API

Pages:

- `/` — Dashboard: all items with the scope switch plus type, name, and date filters
- `/meetings` — meeting library
- `/meetings/new` — ingestion form
- `/meetings/[id]` — source material, grouped extraction, failure state, and retry
- `/settings` — configure or remove the saved DeepSeek key
- `/settings/categories` — category manager and AI cleanup
- `/topics` — canonical topic index
- `/topics/[slug]` — chronological topic history, category picker, and related items
- `/threads` — conversation chains, link suggestions, and reconciliation
- `/threads/[id]` — full chain with gaps, resumptions, evidence, and manual controls
- `/knowledge` — searchable, filterable knowledge base with a review queue
- `/knowledge/[id]` — knowledge statement, confidence breakdown, sources, and review actions
- `/contradictions` — same-topic, same-person conflict findings with details and review actions

JSON endpoints:

| Method | Route | Result |
| --- | --- | --- |
| `GET` | `/api/meetings` | Meeting summaries |
| `POST` | `/api/meetings` | Create and extract; `201` on success |
| `GET` | `/api/meetings/:id` | Meeting detail |
| `PATCH` | `/api/meetings/:id` | Correct the meeting date |
| `POST` | `/api/meetings/:id/retry` | Retry an eligible failed or stale meeting |
| `GET` | `/api/settings/deepseek` | Whether a key is configured and its source; never the key |
| `PUT` | `/api/settings/deepseek` | Save or replace the DeepSeek key |
| `DELETE` | `/api/settings/deepseek` | Remove the saved key, falling back to the environment |
| `GET` | `/api/topics` | Topic summaries, categories, and meeting counts |
| `GET` | `/api/topics/:slug` | Cross-meeting topic history with item metadata and category |
| `PATCH` | `/api/topics/:slug` | Set a topic's category manually |
| `PATCH` | `/api/topics/:slug/thread` | Move a topic to another conversation or split it into a new one |
| `PATCH` | `/api/threads/:id` | Rename a conversation |
| `POST` | `/api/threads/reconcile` | Find links between existing conversations; auto-apply high confidence |
| `POST` | `/api/threads/suggestions/:id` | Confirm or reject a suggested conversation link |
| `POST` | `/api/knowledge/backfill` | Distill knowledge from all ready meetings |
| `PATCH` | `/api/knowledge/:id` | Approve, reject, edit, or merge a knowledge entry |
| `PATCH` | `/api/knowledge/sources/:id` | Correct a source's speaker and timestamp |
| `POST` | `/api/contradictions/backfill` | Detect contradictions across ready meetings |
| `PATCH` | `/api/contradictions/:id` | Set a contradiction's status (open, resolved, dismissed) |
| `GET` | `/api/categories` | Categories with topic usage counts |
| `POST` | `/api/categories` | Add a category |
| `PATCH` | `/api/categories/:id` | Rename or describe a category |
| `DELETE` | `/api/categories/:id` | Delete an unused category |
| `PUT` | `/api/categories/order` | Save the editable category order |
| `POST` | `/api/categories/classify` | Classify fallback topics and enrich existing items |
| `PATCH` | `/api/items/:type/:id` | Toggle urgency; `type` is `question`, `plan`, `decision`, or `action` |
| `GET` | `/api/items/:type/:id/related-content` | Conversation-scoped related content for one item |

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
- `lib/meetings/read.ts` is the read layer, including the unbounded Dashboard read and its scope, type, and name filters. Server pages and GET handlers call `await io()` before reading so synchronous `better-sqlite3` work is per-request rather than performed while prerendering.
- `lib/categories/` owns the category taxonomy, manual overrides, AI classification/enrichment, and HTTP error mapping. `lib/categories/tone.ts` contains presentational tone classes.
- `lib/threads/` owns conversation membership, AI link matching and reconciliation, the chain read model, and manual thread operations. Threads are independent of topic categories; a topic belongs to exactly one thread.
- `lib/knowledge/` owns knowledge distillation, verbatim grounding, deterministic confidence scoring, review actions, and the searchable read model. Knowledge sources are immutable snapshots that survive source-item deletion.
- `lib/contradictions/` owns same-topic, same-person contradiction detection, its classification prompt, and the reviewable findings read model.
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

Tests use temporary migrated databases and fake model responses. The suite covers normalization, schema and grounding checks, correction-call limits, transactional persistence, category persistence precedence and CRUD, AI backfill classification/enrichment and rerun safety, retry claims, credential precedence and storage, settings/status views, read-model aggregation, Dashboard filtering/ordering/counts, related-content drawer grouping and scope, item-to-conversation resolution, untopiced fallback, speaker grounding, conversation chain gaps/resumptions, link confidence handling, manual conversation changes, date correction, presentation components, and form behavior. No automated test calls the live DeepSeek API.

To exercise the live model, save a key in Settings (or set `DEEPSEEK_API_KEY`) and submit a meeting in the UI. If the native `better-sqlite3` install fails on a machine, run `npm rebuild better-sqlite3`.

## Known scope limits

- The app is unauthenticated. Run it locally; do not expose it as a public multi-user service without adding access control.
- The saved DeepSeek key is stored unencrypted in the local SQLite database. Anyone with access to this app or its database can use or replace it.
- Transcripts and TL;DR action items are sent to DeepSeek for extraction and cleanup. Extracted text, people, dates, categories, urgency flags, and citations are advisory; verify important details against the original transcript.
- Said by, Responsible, Due, and Involved support “Not stated” but cannot be edited manually; category and urgency are the manual overrides.
- There is no editing or deletion of meetings, search, pagination, re-extraction of ready meetings, action-completion status, category merging, speaker management, audio upload, or automatic polling for a processing meeting.
- Citation speaker and timestamp metadata are not independently verified; citation quotes are.
- Topic grouping does not resolve synonyms or translations. Conversation grouping is the separate, reviewable layer that links differently named topics across meetings.
- The AI cleanup fills missing metadata and urgency only; it never replaces existing item text, citations, IDs, or established owners and due dates.
