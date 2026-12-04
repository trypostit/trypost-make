# TryPost on Make Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** A Make custom app "TryPost" (connection, 7 instant triggers, 3 polling triggers, 16 actions incl. the universal module, 4 searches) generated from typed TypeScript, tested with Vitest, uploaded to Make with `@makehq/sdk`, ready for Make's app review.

**Architecture:** Every Make section (Base, connection, webhooks, RPCs, module `api`/`parameters`/`expect`/`interface`/`samples`/`epoch`) is a typed TypeScript value built from shared definitions (one post output mapping, one set of post fields, one error table). `render()` turns the app definition into JSON files under `dist/app/`; `upload` pushes those files into an existing Make app and reads every section back. Tests assert the generated sections (requests, mappings, interfaces vs samples) and validate them against Make's editor JSON schemas; live checks run against Make and TryPost Cloud only in the tasks marked LIVE.

**Tech Stack:** Node 22, TypeScript (strict, ES modules), Vitest, ajv (schema validation), `@makehq/sdk` 1.8.1 pinned exactly, `tsc-alias` not needed (scripts run with `tsx`).

**Spec:** `docs/superpowers/specs/2026-12-04-trypost-make-design.md` (read it first). Field lists, copy and API shapes are ported from the Zapier app at `~/Herd/trypost-zapier` (read-only reference; never edit it).

## Global Constraints

- No change to the TryPost Laravel app; only endpoints in `openapi.json` (trypostit/trypost-docs).
- TryPost Cloud only: Base `baseUrl` is `https://app.trypost.it/api`. `TRYPOST_API_URL` overrides it only when rendering for local tests; never a connection field.
- Connection: one field `apiKey` (type `password`, label "API Key"); `Authorization: Bearer {{connection.apiKey}}`; validation `GET /workspace`; `request.headers.authorization` sanitized in Base and connection logs.
- Error table (Base and connection `response.error`): 401 → `InvalidAccessTokenError`; 402 → `InvalidConfigurationError` "The workspace has no active subscription."; 403 → `InvalidConfigurationError` "The API key's user is not a workspace admin."; 422 → `DataError` with TryPost's message and each field as `field: message`; 429 → Make default `RateLimitError`; 5xx → Make default `ConnectionError`.
- Lists: `page` param, stop at `meta.last_page`; never follow `links.next`; arrays sent as `channels[]` / `labels[]`.
- Searches, polling triggers and list RPCs have a `limit` parameter (default 10 for modules; RPCs page to the end with a hard cap of 1000 items).
- Output keys are the Zapier app's flat keys (`trypost-zapier/src/types/*.ts`: `Post`, `PostAwaitingApproval`, `Idea`, `SocialAccount`, `Label`, `Note`); dates ISO 8601 UTC; REST `Y-m-d H:i:s` values are parsed as UTC.
- No custom IML functions; built-in IML only.
- Module names (Make `name`, snake_case) and labels follow Make conventions; labels exactly as the spec's tables.
- English only in code, copy, samples (sample person `Jane Cooper`). Everything typed: no `any`; field lists end with `satisfies Parameter[]`.
- Imports through `@/` (`tsconfig` `paths`, `vitest.config.ts` alias), `.js` extension on imports.
- Never print or commit `MAKE_API_KEY` or any TryPost key; `.env.local` is git-ignored. The owner creates every credential; the agent never types one.
- Never publish an app, request review, or delete a Make component; those are the owner's steps.
- Commits: conventional English messages, no `Co-Authored-By` or AI attribution. Commit per task as the steps say; push only when the owner asks.

## Review Focus

- An optional input left empty (`""`, empty array) must be left out of the request, not sent as empty (Update a Post would clear the text otherwise) — every optional body/query value goes through `optional()` (Task 2), tested in Tasks 9–12.
- A delivery of type `webhook.test`, of another event, or for another channel than the filter must not produce a bundle — webhook `condition` tests in Task 7.
- A post sent for approval again after a rejection must fire Watch Posts Awaiting Approval again, and an unchanged pending post must not fire twice — trigger progress test in Task 8.
- A REST date (`2026-12-04 15:00:00`) and a webhook ISO date must both come out as the same ISO UTC string, and a null date must stay null (not "Invalid date") — output mapping tests in Task 5.
- Detach of a webhook TryPost already deleted (404) counts as done — detach test in Task 7.

---

### Task 1: Repository scaffold, section model and render

**Files:**
- Create: `package.json`, `package-lock.json`, `tsconfig.json`, `vitest.config.ts`, `.gitignore`, `.env.example`, `LICENSE` (MIT, "TryPost"), `AGENTS.md`, `.github/workflows/ci.yml`
- Create: `src/types/make.ts`, `src/types/api.ts`, `src/types/post.ts`, `src/types/idea.ts`, `src/types/socialAccount.ts`, `src/types/label.ts`, `src/types/note.ts`, `src/types/analytics.ts`, `src/types/webhook.ts`
- Create: `src/render.ts`, `src/app.ts`, `scripts/render.ts`
- Create: `src/test/schemas/` (Make editor schemas), `src/test/schema.ts`, `src/test/render.test.ts`

**Interfaces:**
- Produces (`src/types/make.ts`):
  - `type Iml = string`; `type JsonValue`, `type JsonObject`.
  - `enum ModuleType { Trigger = 1, Action = 4, Search = 9, InstantTrigger = 10, Universal = 12 }`.
  - `type ParameterType = 'text' | 'select' | 'date' | 'boolean' | 'array' | 'collection' | 'integer' | 'uinteger' | 'number' | 'url' | 'password' | 'any' | 'hidden'`.
  - `type Parameter = { name: string; type: ParameterType; label: string; required?: boolean; help?: string; default?: JsonValue; advanced?: boolean; multiline?: boolean; time?: boolean; mode?: 'edit'; options?: SelectOptions; spec?: Parameter | Parameter[]; validate?: JsonObject }` where `SelectOptions = { value: string; label: string; nested?: Parameter[] | string }[] | string | { store: string; nested?: Parameter[] | string; label?: string; value?: string; placeholder?: string }` (string = `rpc://name`).
  - `type InterfaceField = { name: string; type: ParameterType; label: string; time?: boolean; spec?: InterfaceField[] }`.
  - `type ModuleDefinition = { name: string; typeId: ModuleType; label: string; description: string; webhook?: string; crud?: 'create' | 'read' | 'update' | 'delete'; api: JsonObject; parameters: Parameter[]; expect: Parameter[] | JsonObject; interface: InterfaceField[]; samples: JsonObject; epoch?: JsonObject }`.
  - `type RpcDefinition = { name: string; label: string; api: JsonObject; parameters: Parameter[] }`.
  - `type WebhookDefinition = { name: string; label: string; api: JsonObject; parameters: Parameter[]; attach: JsonObject; detach: JsonObject }`.
  - `type ConnectionDefinition = { label: string; api: JsonObject; parameters: Parameter[] }`.
  - `type AppDefinition = { base: JsonObject; connection: ConnectionDefinition; webhooks: WebhookDefinition[]; rpcs: RpcDefinition[]; modules: ModuleDefinition[] }`.
- Produces (`src/render.ts`): `type RenderedApp = Map<string, string>` keyed by `base.json`, `connection/<section>.json`, `webhooks/<name>/<section>.json`, `rpcs/<name>/<section>.json`, `modules/<name>/<section>.json` (sections exactly the SDK's: connection `api`/`parameters`; webhook `api`/`parameters`/`attach`/`detach`; rpc `api`/`parameters`; module `api`/`parameters`/`expect`/`interface`/`samples`/`epoch`), each value `JSON.stringify(section, null, 2) + '\n'`; `render(app: AppDefinition): RenderedApp`; `writeRendered(app: RenderedApp, dir: string): Promise<void>`.
- Produces (`src/app.ts`): `export const app: AppDefinition` (grows task by task; starts with an empty Base `{}`, empty lists and a placeholder connection replaced in Task 3).
- Produces (`src/test/schema.ts`): `validateSection(kind: 'base' | 'connection-api' | 'module-api' | 'parameters' | 'interface' | 'rpc-api' | 'webhook-api' | 'samples' | 'epoch', json: unknown): string[]` (empty = valid), built on ajv with the vendored schemas.
- API types: copy `ApiPost`, `Post`, `PostAwaitingApproval`, `ApiIdea`, `Idea`, `ApiSocialAccount`, `SocialAccount`, `Platform`, `ApiLabel`, `Label`, `LabelRef`, `ApiPostNote`, `Note`, `ApiPostMetrics`, `ApiWorkspaceAnalytics`, `WebhookEvent`, `WebhookDelivery<T>`, `ApiWebhook`, `Paginated<T>`, `ErrorBody`, `Person`, `JsonObject` from `~/Herd/trypost-zapier/src/types/` without the Zapier-specific input/field types.

- [ ] **Step 1: Scaffold.** `npm init`, then `npm install --save-exact @makehq/sdk@1.8.1` and dev deps `typescript vitest ajv tsx @types/node` (exact versions, lockfile committed). Scripts: `"typecheck": "tsc -p tsconfig.json --noEmit"`, `"test": "npm run typecheck && vitest run"`, `"render": "tsx scripts/render.ts"`, `"upload": "tsx scripts/upload.ts"`. `tsconfig`: `strict`, `noImplicitAny`, `noUnusedLocals`, `noUnusedParameters`, `module`/`moduleResolution` `NodeNext`, `paths: { "@/*": ["./src/*"] }`. `.gitignore`: `node_modules`, `dist`, `.env.local`, `.superpowers`. `.env.example` lists `MAKE_API_KEY=`, `MAKE_ZONE=us1.make.com`, `MAKE_APP_NAME=`, `MAKE_APP_VERSION=1` with no values. `AGENTS.md` adapts `~/Herd/trypost-zapier/AGENTS.md` (same rules: `@/` imports, English only, typed, TDD, API contract is `openapi.json`, TryPost Cloud only, no AI attribution, commit/push only when asked) to this layout and adds the Global Constraints above. CI runs `npm ci && npm test && npm run render` on push and PR, Node 22.
- [ ] **Step 2: Vendor the schemas.** Copy the JSON files from `integromat/make-apps-skill` `skills/make-custom-apps/references/editor-schemas/` (with its `LICENSE.md` and `README.md`) into `src/test/schemas/`; record the source commit SHA in `src/test/schemas/SOURCE.md`. If its license does not allow redistribution, keep them out of git (download in a `pretest` script into `node_modules/.cache/make-schemas`) and ledger the ruling.
- [ ] **Step 3: Write the failing tests** in `src/test/render.test.ts`:

```ts
test('render writes one JSON file per section, pretty printed', () => {
  const files = render({ ...app, modules: [fakeModule] });
  expect([...files.keys()]).toEqual(expect.arrayContaining([
    'base.json', 'connection/api.json', 'connection/parameters.json',
    'modules/fake_module/api.json', 'modules/fake_module/parameters.json', 'modules/fake_module/expect.json',
    'modules/fake_module/interface.json', 'modules/fake_module/samples.json',
  ]));
  expect(files.get('modules/fake_module/samples.json')).toBe(`${JSON.stringify(fakeModule.samples, null, 2)}\n`);
});

test('a module without epoch renders no epoch file', () => {
  expect(render({ ...app, modules: [fakeModule] }).has('modules/fake_module/epoch.json')).toBe(false);
});

test('every rendered section of the app passes the Make editor schema', () => {
  for (const [path, json] of render(app)) {
    expect(validateSection(kindOf(path), JSON.parse(json)), path).toEqual([]);
  }
});
```

`fakeModule` is a typed fixture in the test; `kindOf(path)` maps a rendered path to its schema kind (lives in `src/test/schema.ts`).
- [ ] **Step 4: Run** `npx vitest run src/test/render.test.ts` — Expected: FAIL (`render` not defined).
- [ ] **Step 5: Implement** the types, `render`, `writeRendered`, `validateSection`, `app`, and `scripts/render.ts` (renders `app` into `dist/app/`, deleting the folder first).
- [ ] **Step 6: Run** `npm test && npm run render` — Expected: PASS; `dist/app/base.json` exists.
- [ ] **Step 7: Commit** `git add -A && git commit -m "chore: scaffold the Make app generator"`.

---

### Task 2: IML helpers and the shared output mappings

**Files:**
- Create: `src/iml.ts`, `src/outputs.ts`, `src/samples.ts`
- Test: `src/test/iml.test.ts`, `src/test/outputs.test.ts`

**Interfaces:**
- Consumes: Task 1 types.
- Produces (`src/iml.ts`):
  - `iml(expression: string): Iml` → `{{expression}}`.
  - `optional(path: string): Iml` → `{{ifempty(<path>; undefined)}}` (an empty value leaves the key out; `false` and `0` are kept).
  - `optionalList(path: string): Iml` → leaves out an empty or all-empty array (`{{if(length(remove(<path>; "")) > 0; remove(<path>; ""); undefined)}}`).
  - `isoDate(path: string): Iml` → `{{if(<path>; formatDate(parseDate(<path>; "YYYY-MM-DD HH:mm:ss"; "UTC"); "YYYY-MM-DDTHH:mm:ss.SSS[Z]"; "UTC"); null)}}` for REST dates, and `isoDateFromIso(path)` for webhook ISO dates (same output format, `null` kept).
  - `utcDate(path: string): Iml` → a Make `date` parameter sent as ISO 8601 UTC.
- Produces (`src/outputs.ts`): `postOutput(source: 'rest' | 'webhook', item: string): JsonObject` (keys exactly `Post`'s: `id, status, publish_status, content, content_text, content_type, channel_id, network, channel_name, channel_username, scheduled_at, published_at, permalink, error_message, labels, label_names, author_name, created_at, updated_at`; `channel_id` = `social_account.id` else `social_account_id`; `content_text` via built-in `stripHTML`; `label_names` = labels' names joined by `", "`); `postAwaitingApprovalOutput(item)`; `ideaOutput(item)`; `accountOutput(item)`; `labelOutput(item)`; `noteOutput(item)`; and the matching `postInterface: InterfaceField[]`, `postAwaitingApprovalInterface`, `ideaInterface`, `accountInterface`, `labelInterface`, `noteInterface` (dates `type: 'date'`, labels `type: 'array'` of `{id, name}` collections).
- Produces (`src/samples.ts`): `samplePost: Post`, `samplePostAwaitingApproval`, `sampleIdea: Idea`, `sampleAccount: SocialAccount`, `sampleLabel: Label`, `sampleNote: Note` (values ported from `trypost-zapier/src/samples.ts`, already ISO UTC).

- [ ] **Step 1: Write the failing tests:**

```ts
test('optional leaves an empty value out', () => expect(optional('parameters.content')).toBe('{{ifempty(parameters.content; undefined)}}'));

test('a REST date is parsed as UTC and a missing one stays null', () => {
  expect(postOutput('rest', 'item').scheduled_at).toBe(isoDate('item.scheduled_at'));
  expect(postOutput('webhook', 'item').scheduled_at).toBe(isoDateFromIso('item.scheduled_at'));
});

test.each([
  ['post', postOutput('rest', 'item'), postInterface, samplePost],
  ['awaiting approval', postAwaitingApprovalOutput('item'), postAwaitingApprovalInterface, samplePostAwaitingApproval],
  ['idea', ideaOutput('item'), ideaInterface, sampleIdea],
  ['account', accountOutput('item'), accountInterface, sampleAccount],
  ['label', labelOutput('item'), labelInterface, sampleLabel],
  ['note', noteOutput('item'), noteInterface, sampleNote],
])('%s output, interface and sample have the same keys', (_name, output, iface, sample) => {
  const keys = Object.keys(output).sort();
  expect(iface.map((field) => field.name).sort()).toEqual(keys);
  expect(Object.keys(sample).sort()).toEqual(keys);
});

test('post output keys are exactly the Zapier post keys', () => {
  expect(Object.keys(postOutput('rest', 'item'))).toEqual(Object.keys(samplePost));
});
```

- [ ] **Step 2: Run** `npx vitest run src/test/iml.test.ts src/test/outputs.test.ts` — Expected: FAIL (modules missing).
- [ ] **Step 3: Implement** `src/iml.ts`, `src/outputs.ts`, `src/samples.ts` with the signatures above. Interfaces validate with `validateSection('interface', …)`; add that assertion to the `test.each`.
- [ ] **Step 4: Run** `npm test` — Expected: PASS.
- [ ] **Step 5: Commit** `git commit -am "feat: add the shared output mappings and IML helpers"` (add new files first).

---

### Task 3: Base and connection

**Files:**
- Create: `src/base.ts`, `src/connection.ts`; Modify: `src/app.ts`
- Test: `src/test/base.test.ts`

**Interfaces:**
- Consumes: `iml`, Task 1 types.
- Produces: `base: JsonObject`, `connection: ConnectionDefinition`, `apiBaseUrl(): string` (`process.env.TRYPOST_API_URL ?? 'https://app.trypost.it/api'`), `errorResponse: JsonObject` (the error table), wired into `app`.

- [ ] **Step 1: Write the failing tests:**

```ts
test('base sends the key as a bearer token and hides it in logs', () => {
  expect(base.baseUrl).toBe('https://app.trypost.it/api');
  expect(base.headers).toEqual({ Authorization: 'Bearer {{connection.apiKey}}', Accept: 'application/json' });
  expect(base.log).toEqual({ sanitize: ['request.headers.authorization'] });
});

test.each([
  [401, 'InvalidAccessTokenError'], [402, 'InvalidConfigurationError'], [403, 'InvalidConfigurationError'], [422, 'DataError'],
])('status %i maps to %s', (status, type) => {
  expect(errorResponse[String(status)]).toMatchObject({ type });
});

test('429 and 5xx keep Make defaults', () => {
  expect(errorResponse).not.toHaveProperty('429');
  expect(errorResponse).not.toHaveProperty('500');
});

test('422 lists each field with its message', () => {
  expect((errorResponse['422'] as JsonObject).message).toContain('body.errors');
});

test('the connection validates the key against GET /workspace and names itself after the workspace', () => {
  expect(connection.api).toMatchObject({ url: 'https://app.trypost.it/api/workspace', method: 'GET', log: { sanitize: ['request.headers.authorization'] } });
  expect(connection.api.response).toMatchObject({ metadata: { type: 'text', value: '{{body.data.name}}' } });
  expect(connection.parameters).toEqual([{ name: 'apiKey', type: 'password', label: 'API Key', required: true, help: expect.stringContaining('Settings') }]);
});
```

- [ ] **Step 2: Run** `npx vitest run src/test/base.test.ts` — Expected: FAIL.
- [ ] **Step 3: Implement.** The 422 message joins `body.message` and each `field: message` of `body.errors` with built-in IML (`join(map(...))`); 401/402/403 messages per Global Constraints, prefixed by TryPost's `body.message` when present. Verify the `/workspace` response envelope (`data.name` vs `name`) in `openapi.json` before fixing the test value.
- [ ] **Step 4: Run** `npm test` — Expected: PASS (schema check from Task 1 now covers Base and connection).
- [ ] **Step 5: Commit** `git commit -am "feat: add the TryPost API key connection and error handling"`.

---

### Task 4: Upload with read-back

**Files:**
- Create: `src/upload/client.ts`, `src/upload/upload.ts`, `scripts/upload.ts`
- Test: `src/test/upload.test.ts`, `src/test/fixtures/fakeClient.ts`

**Interfaces:**
- Consumes: `RenderedApp`, `render`, `app`.
- Produces:
  - `type ManagementClient` = `Pick` of `make.sdk` `apps` (`get`, `setSection`, `getSection`, `setIcon`), `connections` (`list`, `create`, `setSection`, `getSection`), `webhooks` (`list`, `create`, `setSection`, `getSection`), `rpcs` (`list`, `create`, `update`, `setSection`, `getSection`), `modules` (`list`, `update`, `setSection`, `getSection`) plus `fetch` (for module creation, whose REST body takes `connection` and `webhook`: `POST /sdk/apps/{app}/{version}/modules` with `{ name, typeId, label, description, moduleInitMode: 'blank', connection, webhook, crud }`).
  - `type UploadTarget = { appName: string; appVersion: number }`.
  - `type UploadReport = { ok: boolean; steps: { name: string; status: 'ok' | 'failed' | 'skipped'; detail?: string }[] }`.
  - `uploadApp(client: ManagementClient, target: UploadTarget, definition: AppDefinition): Promise<UploadReport>`.
  - `scripts/upload.ts`: reads `.env.local` (`MAKE_API_KEY`, `MAKE_ZONE` matching `/^[a-z0-9-]+\.make\.com$/`, `MAKE_APP_NAME`, `MAKE_APP_VERSION`), builds `new Make(key, zone)`, runs `uploadApp`, prints the report without section contents, error bodies or the key; `--dry-run` uses the fake client.

Rules the tests pin: the target app must already exist and `apps.get` must report it `public === false` before any write when its name ends with `-testing`, otherwise only with `--confirm-public-app` (the published app's development version); the connection and webhooks are matched by label (Make names them), RPCs and modules by name; missing components are created, existing ones updated; dependencies first (Base → connection → webhooks → RPCs → modules); each section `setSection` then `getSection` with exact equality; never `delete`, `makePublic` or review calls; stop at the first failure; no automatic retry.

- [ ] **Step 1: Write the failing tests** with `fakeClient()` (records calls, stores sections, can be told to fail a call or return a different readback):

```ts
test('creates missing components in dependency order and reads every section back', async () => {
  const client = fakeClient({ app: { name: 'trypost-testing', version: 1, public: false } });
  const report = await uploadApp(client, target, app);
  expect(report.ok).toBe(true);
  expect(client.kinds()).toEqual(['app', 'connection', ...app.webhooks.map(() => 'webhook'), ...app.rpcs.map(() => 'rpc'), ...app.modules.map(() => 'module')]);
  expect(client.readbacks()).toEqual(client.writes());
});

test('a module is created with its connection and webhook names as Make returned them', async () => {
  const client = fakeClient({ app: testingApp, connectionName: 'trypost3', webhookNames: { watch_published_posts: 'trypost-published7' } });
  await uploadApp(client, target, appWith(watchPublishedPosts));
  expect(client.fetched('POST', '/sdk/apps/trypost-testing/1/modules')[0].body).toMatchObject({ connection: 'trypost3', webhook: 'trypost-published7' });
});

test('stops when a readback differs and never retries', async () => {
  const client = fakeClient({ app: testingApp, corruptReadback: 'base' });
  const report = await uploadApp(client, target, app);
  expect(report.ok).toBe(false);
  expect(report.steps.at(-1)).toMatchObject({ name: 'base.readback', status: 'failed' });
  expect(client.count('setSection')).toBe(1);
});

test('refuses a public app without the explicit flag and never deletes or publishes', async () => {
  const client = fakeClient({ app: { name: 'trypost', version: 1, public: true } });
  expect((await uploadApp(client, { appName: 'trypost', appVersion: 1 }, app)).ok).toBe(false);
  expect(client.count('delete') + client.count('makePublic')).toBe(0);
});

test('existing components are updated, not created again', async () => {
  const client = fakeClient({ app: testingApp, existing: everyComponentOf(app) });
  await uploadApp(client, target, app);
  expect(client.count('create')).toBe(0);
});
```

- [ ] **Step 2: Run** `npx vitest run src/test/upload.test.ts` — Expected: FAIL.
- [ ] **Step 3: Implement** `uploadApp` and the CLI. Check each SDK call's argument order against `node_modules/@makehq/sdk/dist/index.d.ts` (connections and webhooks are app-global: `setSection(name, section, body)`; RPCs and modules take `appName, appVersion`). Report failures with `describeRemoteError`-style text (status category only).
- [ ] **Step 4: Run** `npm test && npm run upload -- --dry-run` — Expected: PASS; dry run prints every step `ok`.
- [ ] **Step 5: Commit** `git commit -am "feat: upload the rendered app to Make with read-back"`.

---

### Task 5: LIVE — owner setup and the webhook/IML spike

Stops for the owner. Ask in one message for everything below, then wait.

**Owner prerequisites:**
1. Make account on US1 with the `@trypost.it` email, an organization "TryPost" and a team "Tests".
2. Two custom apps created in Make → Custom Apps → Create app: name `trypost-testing` (label "TryPost Testing") and name `trypost` (label "TryPost"), theme `#000000` until the icon task; send the exact names Make shows in the URL.
3. A Make API token (Profile → API access) with `sdk-apps:read`, `sdk-apps:write`, `scenarios:read`, `scenarios:run`, `connections:read` in `.env.local` with `MAKE_ZONE=us1.make.com`, `MAKE_APP_NAME=<testing app name>`, `MAKE_APP_VERSION=1`.
4. In the Tests team, a TryPost connection on `TryPost Testing` (after step 1 below uploads it), created by the owner pasting the Zapier test workspace's API key.

**Files:**
- Modify: `docs/superpowers/specs/2026-12-04-trypost-make-design.md` (Signature verification paragraph: result and reason), `src/types/make.ts` / `src/iml.ts` only if the spike proves a helper wrong.
- Create: `docs/spike-2026-12-make-webhooks.md` (what was run and observed; no secrets).

- [ ] **Step 1:** `npm run upload` (Base + connection only so far). Expected: report `ok`; owner creates the connection; Make shows the workspace name as the connection label.
- [ ] **Step 2:** On `TryPost Testing`, hand-build (throwaway, labeled `[SPIKE]`) one dedicated webhook with attach/detach for `post.published` that saves `{{body.id}}` and `{{body.signing_secret}}`, and an instant trigger whose output includes: the raw `headers`, `body`, `{{sha256(createJSON(body); "hex"; webhook.signingSecret)}}` (and `toString(body)` variants), `stripHTML(body.data.content)`, `parseDate`/`formatDate` of a REST-style date, `join(map(body.data.labels; "name"); ", ")`. Owner adds it to a scenario in Tests and publishes a post on a test channel.
- [ ] **Step 3:** Read the execution log (owner screenshot or `make.executions`). Decide: signature verifiable (computed hash equals `X-Webhook-Signature` on several deliveries, including content with `/`, `é` and emoji) → verification on; otherwise off. Confirm each built-in used by `src/iml.ts` and `src/outputs.ts` exists and behaves as assumed; fix helpers and their tests (RED → GREEN) where not.
- [ ] **Step 4:** Rename the spike components `[DO NOT USE]` and hide them (never delete; the app is private, but deletion is the owner's call). Record results in the design doc and the spike note.
- [ ] **Step 5: Commit** `git commit -am "docs: record the Make webhook and IML spike results"`.

---

### Task 6: Dropdown RPCs

**Files:**
- Create: `src/rpcs.ts`; Modify: `src/app.ts`
- Test: `src/test/rpcs.test.ts`

**Interfaces:**
- Consumes: `optional`, Base.
- Produces RPC names used as `rpc://<name>` by later tasks: `list_channels` (`/social-accounts`, label `display_name (network)`, value `id`, paged), `list_labels` (`/labels`, paged), `list_idea_stages` (`/idea-stages`), `list_ideas` (`/ideas`, label title else id, paged), `list_posts` (`/posts`, label first 60 chars of plain text + channel, paged), `list_content_types` (`/content-types`, the chosen channel's network, takes `social_account_id`), `list_pinterest_boards` (`/social-accounts/{{parameters.social_account_id}}/boards`), `list_discord_channels` (`/social-accounts/{id}/channels`), `list_tiktok_privacy_levels` (`/social-accounts/{id}/tiktok-creator-info`, `privacy_level_options`), and `channel_network_fields` (returns the dynamic network parameters of the chosen channel: Pinterest board select, Discord channel select, TikTok privacy select, YouTube title text; empty for other networks) — port the copy from `trypost-zapier/src/dropdowns/index.ts` and `src/fields.ts`.

- [ ] **Step 1: Write the failing tests:**

```ts
test.each(pagedRpcs)('%s pages with page until meta.last_page and caps at 1000', (name) => {
  const rpc = rpcNamed(name);
  expect(rpc.api).toMatchObject({ qs: { page: 1 }, pagination: { qs: { page: '{{pagination.page}}' }, condition: '{{body.meta.current_page < body.meta.last_page}}' }, response: { limit: 1000, iterate: '{{body.data}}' } });
});

test('list_channels labels a channel with its name and network', () => {
  expect(rpcNamed('list_channels').api.response.output).toEqual({ label: '{{item.display_name}} ({{item.platform}})', value: '{{item.id}}' });
});

test('channel_network_fields returns only the chosen network fields', () => {
  expect(JSON.stringify(rpcNamed('channel_network_fields').api)).toContain('rpc://list_pinterest_boards');
});

test('no RPC follows links.next', () => {
  expect(JSON.stringify(app.rpcs)).not.toContain('links.next');
});
```

- [ ] **Step 2: Run** `npx vitest run src/test/rpcs.test.ts` — Expected: FAIL.
- [ ] **Step 3: Implement** `src/rpcs.ts` and add them to `app.rpcs`. The network-fields RPC first reads the account (`GET /social-accounts` filtered by id client-side, or the single account endpoint if `openapi.json` has one) and maps `platform` to the parameter list with IML `switch`/`if`.
- [ ] **Step 4: Run** `npm test` — Expected: PASS.
- [ ] **Step 5: Commit** `git commit -am "feat: add the dropdown RPCs"`.

---

### Task 7: Webhooks and instant triggers

**Files:**
- Create: `src/webhooks.ts`, `src/modules/instantTriggers.ts`; Modify: `src/app.ts`
- Test: `src/test/instantTriggers.test.ts`

**Interfaces:**
- Consumes: `postOutput('webhook', …)`, `postInterface`, `samplePost`, `list_channels`, spike results (Task 5).
- Produces: `webhookFor(event: WebhookEvent): WebhookDefinition` (name `post_<event suffix>` e.g. `post_published`), and modules `watch_new_posts`, `watch_scheduled_posts`, `watch_unscheduled_posts`, `watch_published_posts`, `watch_failed_posts`, `watch_deleted_posts`, `watch_posts_deleted_on_network` (`ModuleType.InstantTrigger`, labels as in the spec table, descriptions "Triggers when …" ported from the Zapier README trigger table).

- [ ] **Step 1: Write the failing tests:**

```ts
test.each(EVENTS)('%s attaches one webhook for its event and saves the TryPost id', (event) => {
  const hook = webhookFor(event);
  expect(hook.attach).toMatchObject({ url: '/webhooks', method: 'POST', body: { endpoint: '{{webhook.url}}', events: [event] }, response: { data: { externalHookId: '{{body.data.id}}' } } });
  expect(hook.detach).toMatchObject({ url: '/webhooks/{{webhook.externalHookId}}', method: 'DELETE' });
});

test('detach treats a webhook already deleted in TryPost as done', () => {
  expect(JSON.stringify(webhookFor('post.published').detach)).toContain('404');
});

test('a delivery of another type, a test delivery or another channel produces no bundle', () => {
  const condition = webhookFor('post.published').api.condition as string;
  expect(condition).toContain("body.type = \"post.published\"");
  expect(condition).toContain('parameters.channel');
});

test('Watch Deleted Posts outputs only the id and workspace id and has no channel filter', () => {
  const module = moduleNamed('watch_deleted_posts');
  expect(module.interface.map((field) => field.name)).toEqual(['id', 'workspace_id']);
  expect(webhookFor('post.deleted').parameters).toEqual([]);
});

test('every other trigger outputs the shared post shape', () => {
  expect(moduleNamed('watch_published_posts').interface).toEqual(postInterface);
  expect(moduleNamed('watch_published_posts').samples).toEqual(samplePost);
});
```

If Task 5 turned verification on, add: `test('a delivery whose signature does not match is rejected', …)` asserting the condition compares the computed HMAC with `headers.x-webhook-signature`; and the attach saves `signingSecret: '{{body.data.signing_secret}}'`. Check the `/webhooks` response envelope (`data.id` vs `id`) in `openapi.json` before fixing the values.
- [ ] **Step 2: Run** `npx vitest run src/test/instantTriggers.test.ts` — Expected: FAIL.
- [ ] **Step 3: Implement.** Channel filter: webhook parameter `channel` (select, `rpc://list_channels`, optional) on every webhook except `post.deleted`. Module help text says each trigger creates its own webhook in TryPost (Settings → Integrations → Webhooks), removed when the Make webhook is deleted, and that a webhook TryPost paused is fixed by deleting and recreating the trigger's webhook.
- [ ] **Step 4: Run** `npm test` — Expected: PASS.
- [ ] **Step 5: Commit** `git commit -am "feat: add the instant triggers"`.

---

### Task 8: Polling triggers

**Files:**
- Create: `src/modules/pollingTriggers.ts`; Modify: `src/app.ts`
- Test: `src/test/pollingTriggers.test.ts`

**Interfaces:**
- Produces modules `watch_new_ideas`, `watch_posts_awaiting_approval`, `watch_new_social_accounts` (`ModuleType.Trigger`), each with `expect` containing `limit` (uinteger, default 10, required) and an `epoch`.

- [ ] **Step 1: Write the failing tests:**

```ts
test('Watch New Ideas pages newest first and tracks progress by date', () => {
  expect(moduleNamed('watch_new_ideas').api).toMatchObject({ url: '/ideas', response: { limit: '{{parameters.limit}}', trigger: { id: '{{item.id}}', date: expect.stringContaining('item.created_at'), type: 'date', order: 'desc' } } });
});

test('Watch Posts Awaiting Approval fires again for a post sent for approval again', () => {
  const trigger = (moduleNamed('watch_posts_awaiting_approval').api.response as JsonObject).trigger as JsonObject;
  expect(trigger).toMatchObject({ type: 'date', date: expect.stringContaining('approval_requested_at') });
  expect(trigger.id).toBe('{{item.id}}{{item.approval_requested_at}}');
});

test('the output keeps the real post id actions take', () => {
  expect((moduleNamed('watch_posts_awaiting_approval').api.response as JsonObject).output).toMatchObject({ id: '{{item.id}}' });
});

test.each(POLLING)('%s has a limit, an epoch and pages until the last page', (name) => {
  const module = moduleNamed(name);
  expect(module.expect).toEqual(expect.arrayContaining([expect.objectContaining({ name: 'limit', type: 'uinteger', required: true })]));
  expect(module.epoch).toBeDefined();
  expect(JSON.stringify(module.api)).toContain('body.meta.last_page');
});
```

Ruling allowed: if the spike or Make's trigger docs show `trigger.id` must be the record id, keep progress by `approval_requested_at` date with ties broken by id instead, and change the test to match — ledger it.
- [ ] **Step 2: Run** — Expected: FAIL.
- [ ] **Step 3: Implement** (`watch_posts_awaiting_approval` sends `status=pending_approval`; social accounts track by `id` with `type: 'id'` only if `openapi.json` documents an order, else by `created_at` if present; check the account shape there).
- [ ] **Step 4: Run** `npm test` — Expected: PASS.
- [ ] **Step 5: Commit** `git commit -am "feat: add the polling triggers"`.

---

### Task 9: Post actions

**Files:**
- Create: `src/fields.ts`, `src/modules/postActions.ts`; Modify: `src/app.ts`
- Test: `src/test/postActions.test.ts`

**Interfaces:**
- Produces (`src/fields.ts`): `channelField: Parameter` (select `rpc://list_channels`, required, nested `rpc://channel_network_fields`), `channelsField` (multiple select), `postIdField` (select `rpc://list_posts`, mappable, help "Pick a post, or map the ID from a TryPost trigger or Search Posts."), `labelsField` (multiple, `rpc://list_labels`), `mediaUrlsField` (array of `url`), `metaJsonField` (`any`/text, advanced, help with the docs link), `statusField` (select Draft/Schedule/Publish now → `draft`/`scheduled`/`publishing`, nested schedule fields: When → `date`/`queue`, nested `scheduled_at` date or `queue` Next free/Top), `contentTypeField` (`rpc://list_content_types`), `postBody(): JsonObject` (every optional through `optional`/`optionalList`; `scheduled_at` through `utcDate`; `media` from URLs; `meta` merges the JSON field with `board_id`, `channel_id`, `privacy_level`, `title`).
- Produces modules: `create_post` (POST `/posts`), `create_posts_on_several_channels` (POST `/posts/batch`, `destinations` from the selected channels, meta from the JSON field only), `update_post` (PUT `/posts/{{parameters.post_id}}`, every field optional and left out when empty), `delete_post` (DELETE, outputs `{ id }`), `attach_media_to_post` (POST `/posts/{id}/media/from-url`, up to 10 URLs, outputs the post plus `failed_urls`). Copy from `trypost-zapier/src/creates/post.ts`, `postBatch.ts`, `postEdits.ts`.

- [ ] **Step 1: Write the failing tests:**

```ts
test('Create a Post sends the composed body and outputs the shared post', () => {
  const module = moduleNamed('create_post');
  expect(module.api).toMatchObject({ url: '/posts', method: 'POST', body: postBody(), response: { output: postOutput('rest', 'body.data') } });
  expect(module.interface).toEqual(postInterface);
});

test('every optional value is left out when empty', () => {
  const body = postBody();
  for (const key of ['content', 'content_type', 'queue']) expect(body[key]).toBe(optional(`parameters.${key}`));
  expect(body.label_ids).toBe(optionalList('parameters.label_ids'));
});

test('a scheduled time is sent as UTC and only when scheduling at a date', () => {
  expect(postBody().scheduled_at).toContain(utcDate('parameters.scheduled_at'));
});

test('invalid Network Settings JSON is refused with a clear message', () => {
  expect(JSON.stringify(moduleNamed('create_post').api)).toContain('Network Settings must be a JSON object.');
});

test('Update a Post never sends an empty text', () => {
  expect((moduleNamed('update_post').api.body as JsonObject).content).toBe(optional('parameters.content'));
});

test('Create Posts on Several Channels sends one destination per channel', () => {
  expect(moduleNamed('create_posts_on_several_channels').api).toMatchObject({ url: '/posts/batch', method: 'POST', response: { iterate: '{{body.data}}' } });
});
```

- [ ] **Step 2: Run** — Expected: FAIL.
- [ ] **Step 3: Implement.** Check `/posts`, `/posts/batch`, `/posts/{post}/media/from-url` bodies and responses in `openapi.json`; the batch response decides `iterate` (adjust the test value to the documented envelope before implementing).
- [ ] **Step 4: Run** `npm test` — Expected: PASS.
- [ ] **Step 5: Commit** `git commit -am "feat: add the post actions"`.

---

### Task 10: Approval and note actions

**Files:** Create `src/modules/approvalActions.ts`; Modify `src/app.ts`; Test `src/test/approvalActions.test.ts`.

**Interfaces:** modules `approve_post` (POST `/posts/{id}/approve`, `publish_now` boolean, `scheduled_at` optional date → `utcDate`, outputs the post), `reject_post` (POST `/posts/{id}/reject`, outputs the post), `add_note_to_post` (POST `/posts/{id}/notes`, `body` required text, outputs `noteOutput`). Copy from `trypost-zapier/src/creates/approvals.ts`.

- [ ] **Step 1: Failing tests** — each module's url/method/body/output/interface, e.g.:

```ts
test('Approve a Post keeps the requested time unless a new one or now is given', () => {
  expect(moduleNamed('approve_post').api.body).toEqual({ publish_now: optional('parameters.publish_now'), scheduled_at: utcDate('parameters.scheduled_at') });
});
test('Add a Note outputs the note', () => expect(moduleNamed('add_note_to_post').interface).toEqual(noteInterface));
```

- [ ] **Step 2: Run** — FAIL. **Step 3:** implement. **Step 4:** `npm test` — PASS. **Step 5:** `git commit -am "feat: add the approval and note actions"`.

---

### Task 11: Idea, label, metrics and analytics actions

**Files:** Create `src/modules/ideaActions.ts`, `src/modules/reportActions.ts`; Modify `src/app.ts`; Test `src/test/ideaActions.test.ts`, `src/test/reportActions.test.ts`.

**Interfaces:**
- `create_idea` (POST `/ideas`), `update_idea` (PUT `/ideas/{id}`, optional fields left out), `move_idea_to_stage` (PUT `/ideas/{id}` with only `idea_stage_id`), `delete_idea` (DELETE, outputs `{ id }`), `create_label` (POST `/labels`, `color` default as in `trypost-zapier/src/creates/labels.ts`).
- `get_post_metrics` (GET `/posts/{id}/metrics`): output `post_id`, `network`, `publish_status`, `permalink`, `available`, `reason`, the nine snapshot counts of `SNAPSHOT_COUNTS` (`trypost-zapier/src/normalize.ts`), each per-network metric documented in `openapi.json` under the same key Zapier uses, and `raw` (the whole `metrics` object).
- `get_workspace_analytics` (GET `/analytics`, `range` 7d/30d/mtd/custom with nested `start`/`end` dates, `channels[]`, `labels[]` optional): output `start`, `end`, `<name>_value` / `_previous` / `_change` for every summary name documented in `openapi.json`, `top_posts`, and `raw`.

- [ ] **Step 1: Failing tests**, including:

```ts
test('Move an Idea to a Stage sends only the stage', () => expect(moduleNamed('move_idea_to_stage').api).toMatchObject({ method: 'PUT', body: { idea_stage_id: '{{parameters.idea_stage_id}}' } }));
test('metrics keep the full response in raw', () => expect(Object.keys(moduleNamed('get_post_metrics').api.response.output)).toContain('raw'));
test('analytics declares value, previous and change for every documented summary', () => {
  for (const name of DOCUMENTED_SUMMARIES) for (const suffix of ['value', 'previous', 'change']) expect(moduleNamed('get_workspace_analytics').interface.map((f) => f.name)).toContain(`${name}_${suffix}`);
});
test('a channel filter that is not a TryPost channel id is refused before the request', () => {
  expect(JSON.stringify(moduleNamed('get_workspace_analytics').api)).toContain('is not a TryPost channel ID');
});
```

`DOCUMENTED_SUMMARIES` is the list read from `openapi.json`'s analytics schema, written as a constant in `src/modules/reportActions.ts`.
- [ ] **Step 2:** FAIL. **Step 3:** implement (channel id check: IML `if` with a UUID regex `contains(...)`/`match` built-in confirmed in Task 5, raising `DataError` through `response.valid` or a pre-check). **Step 4:** `npm test` PASS. **Step 5:** `git commit -am "feat: add the idea, label and report actions"`.

---

### Task 12: Searches and the universal module

**Files:** Create `src/modules/searches.ts`, `src/modules/universal.ts`; Modify `src/app.ts`; Test `src/test/searches.test.ts`.

**Interfaces:**
- `search_posts` (`ModuleType.Search`, GET `/posts` with `search`, `status`, `channels[]` optional; `limit`; pages; outputs the post), `search_ideas` (pages `/ideas`, keeps titles containing the text ignoring case via `response.iterate` with a filter, `limit`), `search_social_accounts` (name or username, ignoring case), `search_labels` (name, ignoring case).
- `make_an_api_call` (`ModuleType.Universal`): `url` (text, required, help "Path after https://app.trypost.it/api, e.g. /posts"), `method` (GET/POST/PUT/PATCH/DELETE), `headers` (array of key/value), `qs` (array of key/value), `body` (any); output `body`, `headers`, `statusCode`. The connection's bearer header is applied by Base; the url must start with `/`.

- [ ] **Step 1: Failing tests**, including:

```ts
test('Search Posts sends filters on every page and stops at the limit', () => {
  const api = moduleNamed('search_posts').api;
  expect(api).toMatchObject({ url: '/posts', qs: { search: optional('parameters.search'), status: optional('parameters.status'), 'channels[]': optionalList('parameters.channels'), page: 1 }, response: { limit: '{{parameters.limit}}' } });
  expect(JSON.stringify(api)).not.toContain('links.next');
});
test('Search Ideas matches the title ignoring case', () => expect(JSON.stringify(moduleNamed('search_ideas').api)).toContain('lower('));
test('the universal module calls a TryPost path with the connection', () => expect(moduleNamed('make_an_api_call').typeId).toBe(ModuleType.Universal));
test('every module of the app has a label, a description and a sample', () => {
  for (const module of app.modules) {
    expect(module.label, module.name).not.toBe('');
    expect(module.description, module.name).not.toBe('');
    if (module.typeId !== ModuleType.Universal) expect(Object.keys(module.samples), module.name).not.toHaveLength(0);
  }
});
test('the app has exactly the modules the spec lists', () => expect(app.modules.map((m) => m.name).sort()).toEqual(SPEC_MODULES.sort()));
```

`SPEC_MODULES` (in the test) lists the 30 module names from Tasks 7–12.
- [ ] **Step 2:** FAIL. **Step 3:** implement. **Step 4:** `npm test` PASS. **Step 5:** `git commit -am "feat: add the searches and the universal module"`.

---

### Task 13: Icon, README and app documentation

**Files:** Create `assets/icon.png` (512×512, PNG, ≤ 500 kB; white/transparent background, mark in black so Make renders it white on the theme color), `README.md`, `src/docs.md` (the app's Make documentation, uploaded with `apps.setDocs`); Modify `src/upload/upload.ts` (`setIcon`, `setDocs` steps), `src/test/upload.test.ts`, `src/test/assets.test.ts`.

- [ ] **Step 1: Failing tests:** `assets/icon.png` is a 512×512 PNG under 500 kB (read the IHDR bytes); the upload sets the icon and docs once and reads the docs back.
- [ ] **Step 2:** FAIL. **Step 3:** produce the icon from TryPost's brand mark (ask the owner for the source file if `~/Herd/trypost-zapier` has none usable; the Zapier logo is a starting point), write README (mirrors `trypost-zapier/README.md`: what you can build, triggers/actions/searches tables with the Make names, connecting your account, usage notes incl. the signature-verification outcome from Task 5, development and releasing with `npm run render` / `npm run upload`), and the theme color decision (ask the owner; default `#000000`). **Step 4:** `npm test` PASS. **Step 5:** `git commit -am "docs: add the README, app docs and icon"`.

---

### Task 14: LIVE — upload to the testing app and RPC checks

- [ ] **Step 1:** `npm test && npm run render && npm run upload` (target `trypost-testing`). Expected: every step `ok`, component counts equal `app`'s (1 connection, 7 webhooks, 10 RPCs, 30 modules).
- [ ] **Step 2:** For each RPC, `make.sdk.rpcs.test` with the owner's TryPost connection (script `scripts/test-rpcs.ts`, typed, no secrets printed). Expected: each list returns at least one item from the Zapier test workspace (channels, labels, stages, ideas, posts, content types; boards/channels/privacy only for channels of those networks). Fix any failing RPC with a failing unit test first.
- [ ] **Step 3:** Ledger the results; commit any fixes (`fix: …`).

---

### Task 15: LIVE — test scenarios for the review (with the owner)

Owner-paced; the agent prepares, the owner clicks where Make needs a person.

- [ ] **Step 1:** Write `docs/test-scenarios.md`: one scenario per group so every module runs at least once, in an order that creates what later modules need (Create an Idea → Update → Move → Search Ideas → Delete; Create a Label → Search Labels; Create a Post (draft) → Update → Attach Media → Add a Note → Search Posts → Delete; Create a Post (schedule on queue) on a channel with posting times; Create Posts on Several Channels; Approve/Reject on posts sent for approval by a member; Publish now on a test channel → Watch Published Posts → Get Post Metrics; Watch Failed Posts via a post the network refuses; Watch Posts Deleted on Network by deleting a published test post on the network; the polling triggers; Get Workspace Analytics; Make an API Call `GET /workspace`), plus the API-error scenario (Create a Post with an empty channel id → 422 `DataError`). No personal data in content.
- [ ] **Step 2:** Owner builds and runs them in the Tests team (the agent may drive the browser on request); confirm each run is green and the logs show sanitized keys.
- [ ] **Step 3:** Fix any module that misbehaves via a failing test first; re-upload; re-run.

---

### Task 16: Release to the `trypost` app (owner submits)

- [ ] **Step 1:** Set `MAKE_APP_NAME` to the `trypost` app; `npm run upload` (no spike components ever reach this app). Expected: report `ok`.
- [ ] **Step 2:** Re-point the test scenarios to `TryPost` (or rebuild them on it) and run each once for recent history.
- [ ] **Step 3:** Hand the owner the review checklist: Publish app (permanent), Prepare for review, author, relationship "I am the vendor", company TryPost + company logo, support contact, scenario links + API-error scenario link, API docs `https://docs.trypost.it/api-reference`, homepage `https://trypost.it`, categories (Marketing → Social media), both declarations, Submit. The agent does none of these.
