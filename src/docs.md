# TryPost

[TryPost](https://trypost.it) is an agentic social media scheduler. This app creates posts and ideas in TryPost from any Make scenario, and starts scenarios when something happens to a post: published, failed, waiting for approval.

## Connecting

1. In TryPost, open **Settings > Integrations > API** and create an API key. Only a workspace admin can create one, and the workspace needs an active subscription.
2. In Make, add a TryPost connection and paste the API key. The connection is named after your workspace.

An API key belongs to one workspace. To work with several workspaces, add one connection per workspace.

## Good to know

- **Instant triggers** create their own webhook in TryPost (under **Settings > Integrations > Webhooks**) and delete it when the webhook is removed in Make. If TryPost pauses it after repeated failed deliveries, delete the webhook in Make and add it again.
- **Scheduling at a date and time** is sent to TryPost as the same instant. **Add to the queue** uses the posting times set for the channel in TryPost.
- **Network settings:** a Pinterest, Discord, TikTok or YouTube channel asks for its board, channel, privacy level or title. Anything else goes in **Network settings (JSON)**; the [API reference](https://docs.trypost.it/api-reference/posts/create-post) lists every setting.
- **Rate limit:** TryPost accepts 60 requests a minute per workspace.

[Documentation](https://docs.trypost.it) · [API reference](https://docs.trypost.it/api-reference/introduction)
