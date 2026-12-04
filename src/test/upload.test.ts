import { expect, test } from 'vitest';

import { everyComponentOf, fakeClient } from '@/test/fixtures/fakeClient.js';
import type { FakeApp } from '@/test/fixtures/fakeClient.js';
import { app } from '@/app.js';
import { ModuleType } from '@/types/make.js';
import type { AppDefinition, ModuleDefinition, RpcDefinition, WebhookDefinition } from '@/types/make.js';
import type { UploadTarget } from '@/upload/client.js';
import { uploadApp } from '@/upload/upload.js';

const target: UploadTarget = { appName: 'trypost-testing', appVersion: 1 };

const testingApp: FakeApp = { name: 'trypost-testing', version: 1, public: false };

const publishedWebhook: WebhookDefinition = {
  name: 'watch_published_posts',
  label: 'Published Posts',
  api: {},
  parameters: [],
  attach: { url: '/webhooks', method: 'POST' },
  detach: { url: '/webhooks/{{webhook.id}}', method: 'DELETE' },
};

const listChannels: RpcDefinition = { name: 'list_channels', label: 'List Channels', api: { url: '/social-accounts' }, parameters: [] };

const watchPublishedPosts: ModuleDefinition = {
  name: 'watch_published_posts',
  typeId: ModuleType.InstantTrigger,
  label: 'Watch Published Posts',
  description: 'Triggers when a post is published.',
  webhook: 'watch_published_posts',
  api: { output: '{{body.data}}' },
  parameters: [],
  expect: [],
  interface: [],
  samples: {},
};

const fullApp: AppDefinition = { ...app, webhooks: [publishedWebhook], rpcs: [listChannels], modules: [watchPublishedPosts] };

test('creates missing components in dependency order and reads every section back', async () => {
  const client = fakeClient({ app: testingApp });
  const report = await uploadApp(client, target, fullApp);

  expect(report.ok).toBe(true);
  expect(client.kinds()).toEqual(['app', 'connection', 'webhook', 'rpc', 'module']);
  expect(client.readbacks()).toEqual(client.writes());
  expect(client.count('create')).toBe(4);
});

test('a module is created with its connection and webhook names as Make returned them', async () => {
  const client = fakeClient({ app: testingApp, connectionName: 'trypost3', webhookNames: { 'Published Posts': 'trypost-published7' } });
  await uploadApp(client, target, fullApp);

  expect(client.fetched('POST', '/sdk/apps/trypost-testing/1/modules')[0]?.body).toMatchObject({
    name: 'watch_published_posts',
    typeId: 10,
    moduleInitMode: 'blank',
    connection: 'trypost3',
    webhook: 'trypost-published7',
  });
  expect(client.writes().has('webhook:trypost-published7/attach')).toBe(true);
});

test('stops when a readback differs and never retries', async () => {
  const client = fakeClient({ app: testingApp, corruptReadback: 'base' });
  const report = await uploadApp(client, target, fullApp);

  expect(report.ok).toBe(false);
  expect(report.steps.at(-1)).toMatchObject({ name: 'base.readback', status: 'failed' });
  expect(client.count('setSection')).toBe(1);
});

test('refuses a public app without the explicit flag and never writes, deletes or publishes', async () => {
  const client = fakeClient({ app: { name: 'trypost', version: 1, public: true } });
  const report = await uploadApp(client, { appName: 'trypost', appVersion: 1 }, fullApp);

  expect(report.ok).toBe(false);
  expect(client.count('setSection') + client.count('delete') + client.count('makePublic')).toBe(0);
});

test('a testing app that Make reports public is refused even with the flag', async () => {
  const client = fakeClient({ app: { name: 'trypost-testing', version: 1, public: true } });

  expect((await uploadApp(client, { ...target, confirmPublicApp: true }, fullApp)).ok).toBe(false);
  expect(client.count('setSection')).toBe(0);
});

test('the published app is written with the explicit flag', async () => {
  const client = fakeClient({ app: { name: 'trypost', version: 1, public: true } });

  expect((await uploadApp(client, { appName: 'trypost', appVersion: 1, confirmPublicApp: true }, fullApp)).ok).toBe(true);
});

test('existing components are updated, not created again', async () => {
  const client = fakeClient({ app: testingApp, existing: everyComponentOf(fullApp) });
  const report = await uploadApp(client, target, fullApp);

  expect(report.ok).toBe(true);
  expect(client.count('create')).toBe(0);
  expect(client.count('update')).toBe(2);
});

test('a module without an epoch writes no epoch section', async () => {
  const client = fakeClient({ app: testingApp });
  await uploadApp(client, target, fullApp);

  expect(client.writes().has('module:watch_published_posts/epoch')).toBe(false);
  expect(client.writes().has('module:watch_published_posts/samples')).toBe(true);
});

test('each webhook ends with a manual step to bind it to the connection, since the SDK cannot', async () => {
  const report = await uploadApp(fakeClient({ app: testingApp }), target, fullApp);

  expect(report.ok).toBe(true);
  expect(report.steps).toContainEqual({ name: 'webhook watch_published_posts.connection', status: 'skipped', detail: 'bind it to the TryPost connection in the Make editor' });
});

const assets = { icon: new Uint8Array([1, 2, 3]), docs: '# TryPost\n' };

test('the icon and docs are set once and the docs read back', async () => {
  const client = fakeClient({ app: testingApp });
  const report = await uploadApp(client, target, fullApp, assets);

  expect(report.ok).toBe(true);
  expect(client.count('setIcon')).toBe(1);
  expect(client.count('setDocs')).toBe(1);
  expect(report.steps.map((step) => step.name)).toEqual(expect.arrayContaining(['icon', 'docs', 'docs.readback']));
});

test('docs that read back differently stop the upload', async () => {
  const client = fakeClient({ app: testingApp, corruptReadback: 'docs' });
  const report = await uploadApp(client, target, fullApp, assets);

  expect(report.ok).toBe(false);
  expect(report.steps.at(-1)).toMatchObject({ name: 'docs.readback', status: 'failed' });
});
