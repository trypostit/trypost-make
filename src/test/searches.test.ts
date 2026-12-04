import { expect, test } from 'vitest';

import { app } from '@/app.js';
import { optional, optionalList } from '@/iml.js';
import { searches } from '@/modules/searches.js';
import { universal } from '@/modules/universal.js';
import { accountInterface, ideaInterface, labelInterface, postInterface } from '@/outputs.js';
import type { JsonObject } from '@/types/api.js';
import { ModuleType } from '@/types/make.js';
import type { ModuleDefinition } from '@/types/make.js';

test('Search Posts offers only the statuses the post list accepts', () => {
  const status = (searches.find((module) => module.name === 'search_posts')?.expect ?? []).find((field) => field.name === 'status');

  expect((status?.options as { value: string }[]).map((option) => option.value).sort()).toEqual(['draft', 'failed', 'pending_approval', 'published', 'scheduled']);
});

const SPEC_MODULES = [
  'watch_new_posts',
  'watch_scheduled_posts',
  'watch_unscheduled_posts',
  'watch_published_posts',
  'watch_failed_posts',
  'watch_deleted_posts',
  'watch_posts_deleted_on_network',
  'watch_new_ideas',
  'watch_posts_awaiting_approval',
  'watch_new_social_accounts',
  'create_post',
  'create_posts_on_several_channels',
  'update_post',
  'delete_post',
  'attach_media_to_post',
  'approve_post',
  'reject_post',
  'add_note_to_post',
  'create_idea',
  'update_idea',
  'move_idea_to_stage',
  'delete_idea',
  'create_label',
  'get_post_metrics',
  'get_workspace_analytics',
  'search_posts',
  'search_ideas',
  'search_social_accounts',
  'search_labels',
  'make_an_api_call',
];

const moduleNamed = (name: string): ModuleDefinition => {
  const module = [...searches, universal].find((item) => item.name === name);

  if (module === undefined) {
    throw new Error(`No module ${name}`);
  }

  return module;
};

const requestOf = (name: string): JsonObject => moduleNamed(name).api as JsonObject;

const pages = { pagination: { qs: { page: '{{pagination.page}}' }, condition: '{{body.meta.current_page < body.meta.last_page}}' } };

test('Search Posts sends filters on every page and stops at the limit', () => {
  const api = requestOf('search_posts');

  expect(api).toMatchObject({
    url: '/posts',
    qs: { search: optional('parameters.search'), status: optional('parameters.status'), 'channels[]': optionalList('parameters.channels'), page: 1 },
    ...pages,
    response: { limit: '{{parameters.limit}}', iterate: '{{body.data}}' },
  });
  expect(JSON.stringify(api)).not.toContain('links.next');
  expect(moduleNamed('search_posts').interface).toEqual(postInterface);
});

test('Search Ideas matches the title ignoring case', () =>
  expect(requestOf('search_ideas')).toMatchObject({
    url: '/ideas',
    ...pages,
    response: { limit: '{{parameters.limit}}', iterate: { container: '{{body.data}}', condition: '{{contains(lower(ifempty(item.title; "")); lower(parameters.search))}}' } },
  }));

test('Search Social Accounts matches the name or username ignoring case', () => {
  const condition = (((requestOf('search_social_accounts').response as JsonObject).iterate as JsonObject).condition as string);

  expect(condition).toContain('lower(ifempty(item.display_name; ""))');
  expect(condition).toContain('lower(ifempty(item.username; ""))');
});

test('Search Labels matches the name ignoring case', () =>
  expect(((requestOf('search_labels').response as JsonObject).iterate as JsonObject).condition).toBe('{{contains(lower(item.name); lower(parameters.search))}}'));

test.each([
  ['search_posts', postInterface],
  ['search_ideas', ideaInterface],
  ['search_social_accounts', accountInterface],
  ['search_labels', labelInterface],
])('%s is a search with a limit last and the shared output', (name, fields) => {
  const module = moduleNamed(name);

  expect(module.typeId).toBe(ModuleType.Search);
  expect(module.expect.at(-1)).toMatchObject({ name: 'limit', type: 'uinteger', required: true, default: 10 });
  expect(module.interface).toEqual(fields);
});

test('the universal module calls a TryPost path with the connection', () => {
  const module = moduleNamed('make_an_api_call');

  expect(module.typeId).toBe(ModuleType.Universal);
  expect(module.api).toMatchObject({ url: '{{parameters.url}}', method: '{{parameters.method}}', response: { output: { body: '{{body}}', headers: '{{headers}}', statusCode: '{{statusCode}}' } } });
  expect(module.expect[0]).toMatchObject({ name: 'url', required: true, validate: { pattern: '^/' } });
});

test('every module of the app has a label, a description and a sample', () => {
  for (const module of app.modules) {
    expect(module.label, module.name).not.toBe('');
    expect(module.description, module.name).not.toBe('');

    if (module.typeId !== ModuleType.Universal) {
      expect(Object.keys(module.samples), module.name).not.toHaveLength(0);
    }
  }
});

test('the app has exactly the modules the spec lists', () => expect(app.modules.map((module) => module.name).sort()).toEqual([...SPEC_MODULES].sort()));
