import { expect, test } from 'vitest';

import { app } from '@/app.js';
import { pollingTriggers } from '@/modules/pollingTriggers.js';
import { accountInterface, ideaInterface, postAwaitingApprovalInterface } from '@/outputs.js';
import type { JsonObject } from '@/types/api.js';
import { ModuleType } from '@/types/make.js';
import type { ModuleDefinition } from '@/types/make.js';

const POLLING = ['watch_new_ideas', 'watch_posts_awaiting_approval', 'watch_new_social_accounts'];

const moduleNamed = (name: string): ModuleDefinition => {
  const module = pollingTriggers.find((item) => item.name === name);

  if (module === undefined) {
    throw new Error(`No module ${name}`);
  }

  return module;
};

const responseOf = (name: string): JsonObject => (moduleNamed(name).api as JsonObject).response as JsonObject;

test('Watch New Ideas pages newest first and tracks progress by date', () =>
  expect(moduleNamed('watch_new_ideas').api).toMatchObject({
    url: '/ideas',
    response: {
      limit: '{{parameters.limit}}',
      trigger: { id: '{{item.id}}', date: '{{parseDate(item.created_at; "YYYY-MM-DD HH:mm:ss"; "UTC")}}', type: 'date', order: 'desc' },
    },
  }));

test('Watch Posts Awaiting Approval reads pending posts and fires again for a post sent for approval again', () => {
  const trigger = responseOf('watch_posts_awaiting_approval').trigger as JsonObject;

  expect(moduleNamed('watch_posts_awaiting_approval').api).toMatchObject({ url: '/posts', qs: { status: 'pending_approval', page: 1 } });
  expect(trigger).toMatchObject({ type: 'date', order: 'unordered', date: expect.stringContaining('item.approval_requested_at') });
  expect(trigger.id).toBe('{{item.id}}{{item.approval_requested_at}}');
});

test('a pending post without a request time is dated by its last change instead of failing the poll', () =>
  expect((responseOf('watch_posts_awaiting_approval').trigger as JsonObject).date).toBe(
    '{{parseDate(ifempty(item.approval_requested_at; item.updated_at); "YYYY-MM-DD HH:mm:ss"; "UTC")}}',
  ));

test('the awaiting-approval output keeps the real post id actions take', () =>
  expect(responseOf('watch_posts_awaiting_approval').output).toMatchObject({ id: '{{item.id}}', approval_requested_at: expect.any(String) }));

test('Watch New Social Accounts remembers the accounts it has seen, since the API sends no order', () =>
  expect(responseOf('watch_new_social_accounts').trigger).toEqual({ id: '{{item.id}}', type: 'id', order: 'unordered' }));

test.each(POLLING)('%s has a limit and pages until the last page', (name) => {
  const module = moduleNamed(name);

  expect(module.typeId).toBe(ModuleType.Trigger);
  expect(module.parameters).toEqual([expect.objectContaining({ name: 'limit', type: 'uinteger', required: true, default: 10 })]);
  expect(module.expect).toEqual([]);
  expect(module.api).toMatchObject({
    qs: { page: 1 },
    pagination: { qs: { page: '{{pagination.page}}' }, condition: '{{body.meta.current_page < body.meta.last_page}}' },
    response: { iterate: '{{body.data}}', limit: '{{parameters.limit}}' },
  });
});

test.each(['watch_new_ideas', 'watch_posts_awaiting_approval'])('%s lets the user pick where to start', (name) =>
  expect(moduleNamed(name).epoch).toMatchObject({ response: { limit: 300, output: { label: expect.any(String), date: expect.any(String) } } }));

test.each([
  ['watch_new_ideas', ideaInterface],
  ['watch_posts_awaiting_approval', postAwaitingApprovalInterface],
  ['watch_new_social_accounts', accountInterface],
])('%s outputs the shared shape', (name, fields) => expect(moduleNamed(name).interface).toEqual(fields));

test('the app has the polling triggers', () => expect(app.modules).toEqual(expect.arrayContaining(pollingTriggers)));
