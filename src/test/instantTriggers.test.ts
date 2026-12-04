import { expect, test } from 'vitest';

import { app } from '@/app.js';
import { instantTriggers } from '@/modules/instantTriggers.js';
import { postInterface } from '@/outputs.js';
import { samplePost } from '@/samples.js';
import type { JsonObject } from '@/types/api.js';
import { ModuleType } from '@/types/make.js';
import type { ModuleDefinition } from '@/types/make.js';
import type { WebhookEvent } from '@/types/webhook.js';
import { WEBHOOK_EVENTS, webhookFor } from '@/webhooks.js';

const moduleNamed = (name: string): ModuleDefinition => {
  const module = instantTriggers.find((item) => item.name === name);

  if (module === undefined) {
    throw new Error(`No module ${name}`);
  }

  return module;
};

const detachRequests = (event: WebhookEvent): JsonObject[] => {
  const detach = webhookFor(event).detach;

  if (!Array.isArray(detach)) {
    throw new Error('detach is a single request');
  }

  return detach as JsonObject[];
};

test.each(WEBHOOK_EVENTS)('%s attaches one webhook for its event and saves the TryPost id', (event) => {
  const hook = webhookFor(event);

  expect(hook.name).toBe(`post_${event.replace('post.', '')}`);
  expect(hook.attach).toMatchObject({
    url: '/webhooks',
    method: 'POST',
    body: { endpoint: '{{webhook.url}}', events: [event] },
    response: { data: { externalHookId: '{{body.id}}' } },
  });
  expect(detachRequests(event).at(-1)).toMatchObject({ url: '/webhooks/{{webhook.externalHookId}}', method: 'DELETE' });
});

test('detach deletes only a webhook TryPost still has, so one already deleted counts as done', () => {
  const requests = detachRequests('post.published');
  const remove = requests.at(-1) as JsonObject;

  expect(requests[0]).toMatchObject({ url: '/webhooks', method: 'GET', qs: { page: 1 } });
  expect(requests[0]).toMatchObject({ response: { temp: { exists: '{{temp.exists || contains(map(body.data; "id"); webhook.externalHookId)}}' } } });
  expect(requests[1]).toMatchObject({ condition: '{{!temp.exists && temp.last_page >= 2}}' });
  expect(remove.condition).toBe('{{temp.exists}}');
});

test('a delivery of another type, a test delivery or another channel produces no bundle', () => {
  const condition = webhookFor('post.published').api.condition as string;

  expect(condition).toBe('{{body.type = "post.published" && (!parameters.channel || body.data.social_account_id = parameters.channel)}}');
});

test('every post trigger but Watch Deleted Posts offers an optional channel filter', () => {
  expect(webhookFor('post.published').parameters).toEqual([
    expect.objectContaining({ name: 'channel', type: 'select', options: 'rpc://list_channels', required: false }),
  ]);
  expect(webhookFor('post.deleted').parameters).toEqual([]);
  expect(webhookFor('post.deleted').api.condition).toBe('{{body.type = "post.deleted"}}');
});

test('Watch Deleted Posts outputs only the id and workspace id', () => {
  const module = moduleNamed('watch_deleted_posts');

  expect(module.interface.map((field) => field.name)).toEqual(['id', 'workspace_id']);
  expect(Object.keys(module.samples)).toEqual(['id', 'workspace_id']);
});

test('every other trigger outputs the shared post shape from the delivery data', () => {
  const module = moduleNamed('watch_published_posts');

  expect(module.interface).toEqual(postInterface);
  expect(module.samples).toEqual(samplePost);
  expect((webhookFor('post.published').api as JsonObject).output).toMatchObject({
    id: '{{body.data.id}}',
    scheduled_at: expect.stringContaining('formatDate(body.data.scheduled_at;'),
  });
});

test('the webhook shapes each delivery and the instant triggers make no request of their own', () => {
  expect(instantTriggers.map((module) => module.api)).toEqual(instantTriggers.map(() => ({})));
  expect((webhookFor('post.deleted').api as JsonObject).output).toEqual({ id: '{{body.data.id}}', workspace_id: '{{body.data.workspace_id}}' });
});

test('the app has one webhook and one instant trigger per event, linked by name', () => {
  expect(app.webhooks.map((hook) => hook.name)).toEqual(WEBHOOK_EVENTS.map((event) => webhookFor(event).name));
  expect(instantTriggers.map((module) => module.name)).toEqual([
    'watch_new_posts',
    'watch_scheduled_posts',
    'watch_unscheduled_posts',
    'watch_published_posts',
    'watch_failed_posts',
    'watch_deleted_posts',
    'watch_posts_deleted_on_network',
  ]);
  expect(instantTriggers.every((module) => module.typeId === ModuleType.InstantTrigger)).toBe(true);
  expect(instantTriggers.map((module) => module.webhook)).toEqual(app.webhooks.map((hook) => hook.name));
  expect(app.modules).toEqual(expect.arrayContaining(instantTriggers));
});
