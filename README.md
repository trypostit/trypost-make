<p align="center">
  <a href="https://trypost.it">
    <img src="assets/icon.png" alt="TryPost" width="96" height="96">
  </a>
</p>

<h1 align="center">TryPost for Make</h1>

<p align="center">
  Schedule and publish social media posts from your Make scenarios, and act on what happens to them.
</p>

<p align="center">
  <a href="https://github.com/trypostit/trypost-make/actions/workflows/ci.yml"><img src="https://github.com/trypostit/trypost-make/actions/workflows/ci.yml/badge.svg" alt="CI"></a>
  <a href="LICENSE"><img src="https://img.shields.io/badge/license-MIT-blue.svg" alt="MIT license"></a>
  <a href="https://www.make.com/en/integrations"><img src="https://img.shields.io/badge/Make-custom%20app-6d00cc.svg" alt="Make custom app"></a>
</p>

<p align="center">
  <a href="https://trypost.it">Website</a> ·
  <a href="https://docs.trypost.it">Documentation</a> ·
  <a href="https://docs.trypost.it/api-reference/introduction">API reference</a>
</p>

---

[TryPost](https://trypost.it) is an agentic social media scheduler for planning, writing, and publishing on autopilot with your favorite AI agents. This custom app connects it to [Make](https://www.make.com), so any of Make's apps can create posts and ideas in TryPost, and anything TryPost does (a post published, failed or waiting for approval) can start a scenario.

Post to **Instagram, TikTok, LinkedIn, X, Threads, Bluesky, Mastodon, Facebook, YouTube, Pinterest, Telegram, Discord and Google Business Profile**.

> [!NOTE]
> The app is not listed on Make yet. It will be shared here and submitted for Make's review once it is uploaded and tested.

## What you can build

- **Blog to social:** a new RSS item or WordPress post goes to a channel's queue.
- **Content calendar:** each new Google Sheets row becomes a post scheduled at its date.
- **Team alerts:** a published post goes to Slack; a failed one sends an alert.
- **Approvals in Slack:** a post waiting for approval is announced to the approvers.
- **Ideas from anywhere:** a Trello card or Notion page becomes an idea on the TryPost board.
- **Weekly report:** every Monday, the workspace analytics go into a spreadsheet row.

### Example scenarios

```
RSS › Watch RSS feed items        →  TryPost › Create a Post (Add to the queue)
Google Sheets › Watch New Rows    →  TryPost › Create a Post (Schedule at a date and time)
TryPost › Watch Published Posts   →  Slack › Create a Message
TryPost › Watch Failed Posts      →  Gmail › Send an Email
TryPost › Watch Posts Awaiting Approval  →  Slack › Create a Message
Schedule (weekly)                 →  TryPost › Get Workspace Analytics  →  Google Sheets › Add a Row
```

## Triggers

Instant triggers use TryPost webhooks, so they fire as soon as the event happens. Each one except Watch Deleted Posts can be limited to one channel.

| Trigger | Fires when |
| --- | --- |
| Watch New Posts | A post is created, including a post created already scheduled. |
| Watch Scheduled Posts | A post moves to scheduled, such as a draft being scheduled or a post being approved. |
| Watch Unscheduled Posts | A scheduled post goes back to draft or is sent for approval. |
| Watch Published Posts | A post is published on its network. |
| Watch Failed Posts | A post fails to publish. |
| Watch Deleted Posts | A post is deleted in TryPost (only its ID is sent). |
| Watch Posts Deleted on Network | A published post is deleted on its network. |
| Watch Posts Awaiting Approval | A post is sent for approval, including again after a rejection. Checked on the scenario's schedule. |
| Watch New Ideas | An idea is added. Checked on the scenario's schedule. |
| Watch New Social Accounts | A social account is connected. Checked on the scenario's schedule. |

## Actions

| Action | What it does |
| --- | --- |
| Create a Post | Creates a post on one channel: a draft, scheduled at a date and time, added to the channel's queue, or published now. Media from URLs, labels, post type and network settings. |
| Create Posts on Several Channels | Creates the same post on several channels at once. |
| Update a Post | Changes the text, time, media, labels or settings of a post. |
| Delete a Post | Deletes a post. |
| Attach Media to a Post | Adds up to 10 images, videos or PDFs from public URLs, and lists any URL TryPost could not add. |
| Approve a Post | Approves a post waiting for approval, at its requested time, a new time, or now. |
| Reject a Post | Rejects a post waiting for approval; it goes back to draft. |
| Add a Note to a Post | Adds a note for the team to a post. |
| Create an Idea | Adds an idea to the ideas board. |
| Update an Idea | Changes the title, body, stage or labels of an idea. |
| Move an Idea to a Stage | Moves an idea to another stage. |
| Delete an Idea | Deletes an idea. |
| Create a Label | Creates a label. |
| Get Post Metrics | Gets the latest metrics of a published post (impressions, reactions, comments…). |
| Get Workspace Analytics | Gets the analytics of the workspace for a period, compared with the period before. |
| Make an API Call | Calls any TryPost API endpoint with your connection. |

## Searches

| Search | Finds |
| --- | --- |
| Search Posts | Posts matching a text, status or channel: posts without a date first, then the latest by date. |
| Search Ideas | Ideas whose title contains a text. |
| Search Social Accounts | Connected accounts by name or username. |
| Search Labels | Labels by name. |

## Connecting your account

The app signs in with a TryPost API key and works with TryPost Cloud (`app.trypost.it`).

1. In TryPost, open **Settings > Integrations > API** and create an API key. Only a workspace admin can create one, and the workspace needs an active subscription.
2. In Make, add a TryPost connection and paste the key. The connection is named after your workspace.

An API key belongs to one workspace. To work with several workspaces, add one connection per workspace.

## Usage notes

- **Scheduling:** **At a date and time** is sent to TryPost as the same instant. **Add to the queue** uses the posting times set for the channel in TryPost: the next free time, or the top of the queue.
- **Network settings:** when you pick a Pinterest, Discord, TikTok or YouTube channel, Create a Post asks for the board, channel, privacy level or title. Anything else a network takes (polls, thread replies, a first comment, Google Business events) goes in **Network settings (JSON)**; the [API reference](https://docs.trypost.it/api-reference/posts/create-post) lists every setting.
- **Errors:** when TryPost refuses a request, the scenario shows TryPost's own message, for example `This channel has no posting times.` If the API key is revoked, Make asks you to reconnect.
- **Rate limit:** TryPost accepts 60 requests a minute per workspace.
- **Webhooks:** each instant trigger creates its own webhook in TryPost (under **Settings > Integrations > Webhooks**) and deletes it when the webhook is removed in Make. Deliveries reach a private Make URL; Make does not check TryPost's `X-Webhook-Signature`. If TryPost pauses the webhook after repeated failed deliveries, delete the webhook in Make and add it again.

## Development

Requires Node.js 22.

```bash
npm install
npm test           # typechecks and runs every test
npm run render     # writes the app's JSON sections to dist/app
npm run upload -- --dry-run
```

The app is written as typed objects in `src/` and rendered to the JSON sections Make's editor stores. The tests check every request and output against Make's own editor schemas, and the uploader against a fake Make API.

### Project layout

```
src/
├── app.ts               # the whole app: base, connection, webhooks, RPCs and modules
├── base.ts              # base URL, auth header, error handling, sanitized logs
├── connection.ts        # API key connection, tested with GET /workspace
├── webhooks.ts          # one TryPost webhook per instant trigger (attach / detach)
├── rpcs.ts              # dropdowns: channels, labels, ideas, posts, boards…
├── fields.ts            # shared input fields (channel, status, media, labels, network settings)
├── outputs.ts           # one output shape per object (post, idea, account, label, note)
├── modules/             # triggers, actions, searches and Make an API Call
├── upload/              # uploads every section with @makehq/sdk and reads it back
└── test/                # Vitest suites and Make's editor JSON schemas
```

To point the app at a local TryPost while developing, set `TRYPOST_API_URL` (for example `https://trypost.test/api`) before rendering or uploading. The published app always uses TryPost Cloud.

### Releasing

1. Copy `.env.example` to `.env.local` and fill in a Make API token, the zone (`us1.make.com`), the app name and version.
2. `npm run upload` writes every section to `trypost-testing` and reads each one back.
3. Test the scenarios in the testing app, then upload to the public app with `MAKE_APP_NAME=trypost npm run upload -- --confirm-public-app`.

## Resources

- [TryPost](https://trypost.it)
- [TryPost documentation](https://docs.trypost.it)
- [TryPost API reference](https://docs.trypost.it/api-reference/introduction)
- [Make custom apps documentation](https://developers.make.com/custom-apps-documentation)

## License

[MIT](LICENSE)
