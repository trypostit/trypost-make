# TryPost on Make — design

Date: 2026-12-04. Sibling of the Zapier integration (`trypostit/trypost-zapier`, design `docs/superpowers/specs/2026-12-03-trypost-zapier-design.md` there).

## Intent

Publish TryPost as an approved public app on Make (make.com), with the same coverage as the Zapier integration, so people searching Make for "RSS to social", "Sheets to LinkedIn" or "Slack when a post fails" find TryPost and build the scenario in minutes. Make is a second discovery channel next to Zapier; the integration is built once, complete, and then maintained.

## Goals

- Every automation the Zapier app offers works on Make: content from other apps becomes posts or ideas; TryPost events (created, scheduled, published, failed, deleted, waiting for approval) start scenarios; reports go to spreadsheets.
- Pass Make's app review and get listed as an approved app, available to every Make user.
- After approval, apply to Make's Technology Partner Program (free, needs a verified app).

## Non-goals

- Any change to the TryPost Laravel app (owner decision). Everything uses endpoints that exist today (`openapi.json` in `trypostit/trypost-docs`, served at docs.trypost.it/api-reference).
- The same administration the Zapier design excludes: API keys, webhook management beyond the app's own webhooks, idea stages, queue order, posting schedules, repurposes, note reactions, chunked uploads.
- OAuth. The connection uses a TryPost API key (bearer).
- Self-hosted TryPost. TryPost Cloud only (`https://app.trypost.it/api`); no URL field on the connection. A development-only override may point tests and RPC test calls at a local install; users never see it.
- Make's Community Apps program (invite-link apps sold by partners). This is an approved app.
- Zap-style "Find or Create": Make has no such module type; scenarios do it with a search plus a router.

## Anti-goals

- A wide CRUD surface of one module per endpoint. Each module reads as something a person wants to automate.
- Fields that expose internals (`meta` keys, UUIDs to paste by hand) when a dropdown can do it.
- Samples or interfaces that do not match what a live scenario receives.
- An app that only works through "Make an API Call": the universal module is a fallback, not the coverage.
- Relying on anything Make must switch on for us (custom IML functions are off by default). The app is built from declarative communication and Make's built-in IML functions only.

## Constraints

- **Platform:** a Make custom app is IML/JSON component sections (Base, connection, webhooks, RPCs, modules with communication, static and mappable parameters, interface, samples, epoch). It is uploaded with the Make TypeScript SDK (`@makehq/sdk`, pinned exactly; Node 20+), following Make's official `make-custom-apps` skill (`integromat/make-apps-skill`). The VS Code Apps Editor is deprecated and not used.
- **Credentials:** the upload uses a Make API token with `sdk-apps:read` and `sdk-apps:write`, read from `.env.local` (`MAKE_API_KEY`, `MAKE_ZONE`, e.g. `us1.make.com`), git-ignored. The owner creates the token; it never appears in source, prompts, arguments or logs.
- **Make review requirements (mandatory, from the review prerequisites):**
  - Base and connection sanitize the API key in logs and handle errors.
  - The connection validates the key against a real endpoint: a wrong key fails the connection.
  - Every module has a correct label and description (Make naming conventions) and an interface matching its output; all dates are parsed in mappable parameters and formatted in interfaces.
  - The app has a universal module.
  - Search modules, polling triggers and RPCs have a `limit` and paginate where the API pages.
  - Test scenarios use every module at least once, plus one scenario that returns an API error on purpose, with recent run history and no personal data.
  - Published apps cannot be deleted or made private, and their components cannot be deleted (only hidden). Every change after approval, logo included, needs Make's approval.
  - Maintenance after approval: an API checkup every six months, fixing bugs Make validates, answering the App Improvement Ideas board.
- **Icon:** PNG, square, 512–2048 px, at most 500 kB, plus a theme color (hex). White and transparent areas become the theme color; black becomes white. The review form also asks for a company logo (PNG or SVG, transparent).
- **API facts** (same as the Zapier design, verified there):
  - Bearer API key. `GET /api/workspace` validates it; its `name` labels the connection.
  - The key's user must be a workspace admin; 402 without a subscription; 60 requests a minute per workspace (429 with `Retry-After`).
  - Lists page with `page`; read `meta.current_page` / `meta.last_page` and resend the filters. Never follow `links.next` (it drops the filters). Array params go as `channels[]`.
  - Webhooks: `POST /api/webhooks` with `endpoint` (URL, at most 255 characters) and `events[]`, response has `id` and `signing_secret`; `DELETE /api/webhooks/{id}` → 204. Deliveries are `{id, type, data, created_at}` with `X-Webhook-Signature` = hex HMAC-SHA256 of the raw body with the signing secret. TryPost pauses a webhook after 5 failed deliveries in a row and emails the workspace owner.
  - The webhook `data` and `PostResource` differ in fields and date format (`PostResource` uses `Y-m-d H:i:s`). `post.deleted` sends only `{ id, workspace_id }`.
  - `GET /api/posts` filters by `status` and `search`. Posts come unscheduled first, then by `scheduled_at` descending; ideas come newest first.
- **Repository:** `trypostit/trypost-make` (open source, MIT, like the Zapier and n8n integrations), local at `~/Herd/trypost-make`. TypeScript, Vitest. Conventions follow `trypost-zapier`'s `AGENTS.md`: English only, everything typed, `@/` imports, TDD, no AI attribution in commits, commit and push only when asked.

## Approaches considered

1. **Local repo + Make's skill + SDK upload (picked, owner approved).** Sections live in git, are reviewed in PRs, and are uploaded and read back by a script. Same workflow as the Zapier app.
2. **Make web editor + GitHub sync.** Fast to click together, but edits are live remote writes, there are no tests, and the repo becomes a mirror instead of the source.
3. **VS Code Apps Editor.** Deprecated by Make; rejected.

## What it contains

### Connection

API key connection, one field **API key** (password type, from TryPost → Settings → Integrations → API). Sent as `Authorization: Bearer`. Validation: `GET /api/workspace`; the connection's label/metadata is the workspace `name`. The key is sanitized in every log (`request.headers.authorization`).

Errors (Base and connection), shown with TryPost's own message:

| Status | Make error type | Message |
| --- | --- | --- |
| 401 | `InvalidAccessTokenError` | Invalid API key; reconnect. |
| 402 | `InvalidConfigurationError` | The workspace has no active subscription. |
| 403 | `InvalidConfigurationError` | The key's user is not a workspace admin. |
| 422 | `DataError` | TryPost's message, with each field (`queue: This channel has no posting times.`). |
| 429 | `RateLimitError` (Make's default) | Rate limit reached. |
| 5xx | `ConnectionError` (Make's default) | TryPost is unavailable. |

### Instant triggers (attached dedicated webhooks)

One trigger per event; each has its own webhook definition whose **attach** registers `POST /api/webhooks` with `endpoint = webhook.url` and `events = [<its event>]`, saves `id` (and `signing_secret` if verification works, see below) in `response.data`, and whose **detach** sends `DELETE /api/webhooks/{id}` (a 404 counts as done).

| Module | Event |
| --- | --- |
| Watch New Posts | `post.created` |
| Watch Scheduled Posts | `post.scheduled` |
| Watch Unscheduled Posts | `post.unscheduled` |
| Watch Published Posts | `post.published` |
| Watch Failed Posts | `post.failed` |
| Watch Deleted Posts | `post.deleted` |
| Watch Posts Deleted on Network | `post.deleted_on_network` |

- Optional **Channel** filter (dropdown) on every trigger except Watch Deleted Posts; other channels' deliveries are dropped by the webhook `condition`.
- Each delivery outputs one bundle in the normalized post shape (below), and the interface and samples match it.
- Help text says each trigger creates its own webhook in TryPost (visible under Settings → Integrations → Webhooks), removed when the webhook is deleted in Make, and that a webhook TryPost paused after failed deliveries is fixed by deleting and recreating the trigger's webhook.

**Signature verification (decided with the owner):** the Laravel app does not change. The first task is a spike that checks whether Make can verify `X-Webhook-Signature` (HMAC-SHA256 of the raw body) with built-in IML functions and the data a webhook receives. If it can, every trigger rejects a delivery whose signature does not match. If it cannot (no raw body, or no HMAC with a key), the app accepts deliveries without verification and relies on each webhook URL being unique and secret, which is how most Make apps work; the spike's result and the reason are written into this document and the README.

### Polling triggers

| Module | Source | Progress |
| --- | --- | --- |
| Watch New Ideas | `GET /api/ideas` (newest first) | idea `id` + `created_at`, `order: desc` |
| Watch Posts Awaiting Approval | `GET /api/posts?status=pending_approval` | must fire again for a post sent for approval again after a rejection |
| Watch New Social Accounts | `GET /api/social-accounts` | account `id` |

Each has a `limit`, pages until the limit or `meta.last_page`, an Epoch ("choose where to start") and an interface matching its output. The output keeps the record's real `id` (actions take it).

### Actions

| Module | Endpoint |
| --- | --- |
| Create a Post | `POST /api/posts` |
| Create Posts on Several Channels | `POST /api/posts/batch` |
| Update a Post | `PUT /api/posts/{post}` |
| Delete a Post | `DELETE /api/posts/{post}` |
| Attach Media to a Post | `POST /api/posts/{post}/media/from-url` |
| Approve a Post | `POST /api/posts/{post}/approve` |
| Reject a Post | `POST /api/posts/{post}/reject` |
| Add a Note to a Post | `POST /api/posts/{post}/notes` |
| Create an Idea | `POST /api/ideas` |
| Update an Idea | `PUT /api/ideas/{idea}` |
| Move an Idea to a Stage | `PUT /api/ideas/{idea}` with `idea_stage_id` |
| Delete an Idea | `DELETE /api/ideas/{idea}` |
| Create a Label | `POST /api/labels` |
| Get Post Metrics | `GET /api/posts/{post}/metrics` |
| Get Workspace Analytics | `GET /api/analytics` |
| Make an API Call | any `/api/...` path, method, headers, query, body; the connection's key is added |

**Create a Post** fields are the Zapier ones:
- Channel (dropdown from `/social-accounts`), Content, Status (Draft / Schedule / Publish now).
- With Schedule: When (At a date and time / Add to the channel's queue); date-time (Make date, sent as UTC ISO 8601) or queue position (Next free slot / Top of queue).
- Media URLs (array → `media[].url`), Labels (multi-select dropdown).
- Post type (dropdown from `/content-types` for the chosen channel's network; empty = chosen from the media).
- Network settings that appear only for the chosen channel's network (dynamic parameters from RPCs): Pinterest board (`/social-accounts/{id}/boards`), Discord channel (`/social-accounts/{id}/channels`), TikTok privacy level (`/social-accounts/{id}/tiktok-creator-info`), YouTube title, plus an advanced **Network Settings (JSON)** field merged into `meta` for everything else (polls, thread replies, first comment, Google Business events).

Create Posts on Several Channels takes a multi-select of channels and one shared text; network settings per destination come from the JSON field only. Every ID field (post, idea, stage, label, channel) has a dropdown RPC and also accepts a mapped value.

### Searches

| Module | How |
| --- | --- |
| Search Posts | `GET /api/posts` with `search`, `status`, `channels[]`; returns every match up to `limit` |
| Search Ideas | pages `GET /api/ideas`, keeps ideas whose title contains the text (ignoring case), up to `limit` |
| Search Social Accounts | `GET /api/social-accounts`, match by name or username |
| Search Labels | `GET /api/labels`, match by name |

A channel used as a filter must be a TryPost channel ID (UUID); anything else is refused before the request (TryPost would drop the filter and return every channel).

### Output shape

One post shape for every trigger, action and search that returns a post, whether the source is a webhook or the REST API. It uses exactly the Zapier app's keys, flat as Zapier outputs them (`trypost-zapier/src/normalize.ts` and `src/types/post.ts`: `channel_id`, `network`, `channel_name`, `content_text`, `label_names`, …), dates as ISO 8601 UTC, so templates and docs read the same on both platforms. Same for ideas, social accounts, labels and notes.

Get Post Metrics and Get Workspace Analytics: Zapier builds their keys at runtime (one field per network metric; `<name>_value` / `_previous` / `_change` per summary). Make interfaces are declared up front, so these two modules declare the keys TryPost documents in `openapi.json` with the same names as Zapier, and keep the full response in a `raw` collection for anything else. Since custom IML functions are not used, the mapping is declared per module from one shared definition in the repo, so every module emits the same shape.

### Testing and release

- **Two Make apps:** `TryPost Testing` (private, for development and live checks) and `TryPost` (the one published and submitted). The same source uploads to either.
- **Local tests (TDD, Vitest):** every section the repo produces is tested before it exists: request method, path, query, body and sanitization of each module and RPC; error mapping; pagination and limit; webhook attach/detach and condition; that each interface matches its samples; that every module has a label, description and sample; and that every section validates against Make's editor JSON schemas shipped with the skill. The upload script is tested against a mocked SDK client (create private, set section, exact read-back).
- **Live checks:** RPC tests through the SDK against a TryPost test workspace, then test scenarios in Make covering every module plus the API-error scenario, built in a Make team kept for tests.
- **Review submission:** the owner fills and submits the review form (author, relationship to the vendor, company and logo, support contact, scenario links, API docs link, homepage, categories, the two declarations). Publishing is a separate, owner-approved step, done only after test components are removed.

### Templates after approval

The same ten as the Zapier design (RSS → queue, Sheets → scheduled post, WordPress, YouTube, published → Slack, failed → Slack/email, published → Sheets, awaiting approval → Slack, Trello/Notion → idea, weekly analytics → Sheets), built as Make templates once the app is approved.

## Decided by the owner

- Repo `trypost-make` (`trypostit/trypost-make`), local at `~/Herd/trypost-make`.
- Same scope as the Zapier app, built complete in one release.
- No change to the TryPost Laravel app; if Make cannot verify signatures, the app goes without verification.
- Built with Make's skill and SDK from a local repo; designed with Superpowers, implemented with Superpowers TDD.
- TryPost Cloud only.
- Live checks and review scenarios run on TryPost Cloud, in the same test workspace and channels prepared for the Zapier review (Make's servers cannot reach a local install).
- Make zone US1 (`us1.make.com`), under a TryPost organization the owner creates.

## Calls made without the owner (check these)

- One instant trigger and one webhook definition per event, mirroring Zapier.
- Make module names follow Make's conventions ("Watch Published Posts", "Create a Post", "Search Posts").
- No Find or Create; Search Labels plus a router covers it.
- Searches return every match up to `limit` (Make's convention), instead of Zapier's first match.
- Error types per status as in the table above.
- No custom IML functions, so nothing depends on Make enabling them.
- The repo generates the sections from TypeScript (so the shared post shape, fields and error mapping are written once and tested), instead of hand-written JSON files.
- Two Make apps (testing and published), as Make recommends.
- Output keys are Zapier's flat keys; metrics and analytics declare the documented keys plus a `raw` collection.
- A TryPost login for Make's reviewers is not prepared up front: Make's review docs do not ask for one (unlike Zapier). If the reviewers ask, the owner provides one with a non-expiring subscription.

## Left to the builder

- File layout, generator structure, helper names.
- Exact labels, descriptions, help text and samples (must follow Make's naming conventions and match live output).
- How Watch Posts Awaiting Approval tracks progress so a re-sent post fires again.
- How the Channel filter and Network Settings (JSON) are expressed in IML.
- Theme color and icon export (from TryPost's brand assets).
