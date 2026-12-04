import { postOutput } from '@/outputs.js';
import type { JsonObject } from '@/types/api.js';
import type { Parameter, WebhookDefinition } from '@/types/make.js';
import type { WebhookEvent } from '@/types/webhook.js';

export const WEBHOOK_EVENTS: WebhookEvent[] = [
  'post.created',
  'post.scheduled',
  'post.unscheduled',
  'post.published',
  'post.failed',
  'post.deleted',
  'post.deleted_on_network',
];

const WEBHOOK_LOOKUP_PAGES = 4;

const LABELS: Record<WebhookEvent, string> = {
  'post.created': 'New Posts',
  'post.scheduled': 'Scheduled Posts',
  'post.unscheduled': 'Unscheduled Posts',
  'post.published': 'Published Posts',
  'post.failed': 'Failed Posts',
  'post.deleted': 'Deleted Posts',
  'post.deleted_on_network': 'Posts Deleted on Network',
};

const CHANNEL_HELP =
  'Only posts on this channel start the scenario. Leave it empty for every channel. This webhook creates its own webhook in TryPost (Settings > Integrations > Webhooks) and removes it when you delete it in Make. If TryPost pauses it after repeated failed deliveries, delete this webhook in Make and add a new one.';

const channelFilter: Parameter[] = [
  { name: 'channel', type: 'select', label: 'Channel', required: false, options: 'rpc://list_channels', help: CHANNEL_HELP },
];

const lookupPage = (page: number): JsonObject => {
  const request: JsonObject = {
    url: '/webhooks',
    method: 'GET',
    qs: { page },
    response: {
      temp: {
        exists: '{{temp.exists || contains(map(body.data; "id"); webhook.externalHookId)}}',
        last_page: '{{body.meta.last_page}}',
      },
    },
  };

  if (page === 1) {
    return request;
  }

  return { ...request, condition: `{{!temp.exists && temp.last_page >= ${page}}}` };
};

const detach = (): JsonObject[] => [
  ...Array.from({ length: WEBHOOK_LOOKUP_PAGES }, (_, index) => lookupPage(index + 1)),
  { url: '/webhooks/{{webhook.externalHookId}}', method: 'DELETE', condition: '{{temp.exists}}' },
];

const condition = (event: WebhookEvent): string => {
  if (event === 'post.deleted') {
    return `{{body.type = "${event}"}}`;
  }

  return `{{body.type = "${event}" && (!parameters.channel || body.data.social_account_id = parameters.channel)}}`;
};

const output = (event: WebhookEvent): JsonObject => {
  if (event === 'post.deleted') {
    return { id: '{{body.data.id}}', workspace_id: '{{body.data.workspace_id}}' };
  }

  return postOutput('webhook', 'body.data');
};

const parametersFor = (event: WebhookEvent): Parameter[] => {
  if (event === 'post.deleted') {
    return [];
  }

  return channelFilter;
};

export const webhookName = (event: WebhookEvent): string => `post_${event.replace('post.', '')}`;

export const webhookFor = (event: WebhookEvent): WebhookDefinition => ({
  name: webhookName(event),
  label: LABELS[event],
  api: { condition: condition(event), output: output(event) },
  parameters: parametersFor(event),
  attach: {
    url: '/webhooks',
    method: 'POST',
    body: { endpoint: '{{webhook.url}}', events: [event] },
    response: { data: { externalHookId: '{{body.id}}' } },
  },
  detach: detach(),
});

export const webhooks: WebhookDefinition[] = WEBHOOK_EVENTS.map(webhookFor);
