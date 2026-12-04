# TryPost for Make

A public [Make](https://www.make.com) custom app for TryPost Cloud. The app is written in TypeScript (Node 22, ES modules) as typed section objects, rendered to Make's JSON/IML sections and uploaded with `@makehq/sdk`. The design and the plan it was built from are in `docs/superpowers/`.

## Project structure

```
src/
  app.ts              the app definition: base, connection, webhooks, RPCs, modules
  render.ts           render(app) → one JSON file per section; writeRendered()
  types/              make.ts (section model) and one file per TryPost module (api, post, idea, …)
  test/               Vitest tests (*.test.ts); schema.ts validates sections against Make's editor schemas in test/schemas
scripts/
  render.ts           writes dist/app/
  upload.ts           uploads the rendered app into an existing Make app
```

## Rules

- **Imports go through the `@/` alias** (`import { render } from '@/render.js'`), never a relative path, and keep the `.js` extension.
- **English only.** Code, comments, copy, commit messages, test data and sample names (`Jane Cooper`).
- **Everything is typed, tests included.** No `any`; `strict`, `noImplicitAny`, no unused locals or parameters. `npm test` typechecks before Vitest. Parameter lists end with `satisfies Parameter[]`.
- **TDD.** Every behaviour change starts with a failing test in `src/test`, run and seen failing, then the code.
- **Every rendered section passes Make's editor schema** (`src/test/render.test.ts`).
- **The API contract is `openapi.json`** in [trypostit/trypost-docs](https://github.com/trypostit/trypost-docs). Never guess a path, body or response shape.
- **TryPost Cloud only.** The base URL is `https://app.trypost.it/api`; `TRYPOST_API_URL` overrides it for tests only, never as a connection field.
- **No custom IML functions.** Only Make's built-in IML.
- **Empty optional values are left out of requests** (`ifempty(x; undefined)`), never sent as `""`.
- **Output shape** follows the Zapier app's flat keys, with dates in ISO 8601 UTC.
- **Lists page with `page`** and stop at `meta.last_page`; never follow `links.next`. Searches, polling triggers and RPCs honour `limit`.
- **No credentials in code, logs or commits.** The Make API key lives in `.env.local` (git-ignored).
- **Publishing, review requests and deleting Make components are the owner's steps**, never the scripts'.

## Commands

```bash
npm test             # typecheck + every Vitest test
npm run render       # writes dist/app/
npm run upload       # uploads dist into the app named in .env.local (see README)
```

## Git

- Never add `Co-Authored-By` or any AI attribution to commits or pull requests.
- Commit or push only when asked.
