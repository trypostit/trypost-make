import { expect, test } from 'vitest';

import { app } from '@/app.js';
import { CHANNEL_LOOKUP_PAGES, rpcs } from '@/rpcs.js';
import type { JsonObject } from '@/types/api.js';
import type { RpcDefinition } from '@/types/make.js';

const rpcNamed = (name: string): RpcDefinition => {
  const rpc = rpcs.find((item) => item.name === name);

  if (rpc === undefined) {
    throw new Error(`No RPC ${name}`);
  }

  return rpc;
};

const requestsOf = (rpc: RpcDefinition): JsonObject[] => {
  if (!Array.isArray(rpc.api)) {
    throw new Error(`${rpc.name} is a single request`);
  }

  return rpc.api;
};

const requestOf = (rpc: RpcDefinition): JsonObject => {
  if (Array.isArray(rpc.api)) {
    throw new Error(`${rpc.name} is a request chain`);
  }

  return rpc.api;
};

test('every RPC the plan names is in the app', () =>
  expect(app.rpcs.map((rpc) => rpc.name).sort()).toEqual(
    [
      'channel_network_fields',
      'list_channels',
      'list_content_types',
      'list_discord_channels',
      'list_idea_stages',
      'list_ideas',
      'list_labels',
      'list_pinterest_boards',
      'list_posts',
      'list_tiktok_privacy_levels',
    ].sort(),
  ));

test.each([
  ['list_channels', '/social-accounts', 500],
  ['list_labels', '/labels', 500],
  ['list_ideas', '/ideas', 100],
  ['list_posts', '/posts', 100],
])('%s pages with page until meta.last_page and stops at its limit', (name, url, limit) =>
  expect(requestOf(rpcNamed(name))).toMatchObject({
    url,
    qs: { page: 1 },
    pagination: { qs: { page: '{{pagination.page}}' }, condition: '{{body.meta.current_page < body.meta.last_page}}' },
    response: { limit, iterate: '{{body.data}}' },
  }));

test('list_channels labels a channel with its name and network', () =>
  expect((requestOf(rpcNamed('list_channels')).response as JsonObject).output).toEqual({ label: '{{item.display_name}} ({{item.platform}})', value: '{{item.id}}' }));

test('list_posts labels a post with its text and channel', () =>
  expect((requestOf(rpcNamed('list_posts')).response as JsonObject).output).toEqual({
    label: '{{substring(stripHTML(ifempty(item.content; "")); 0; 60)}} · {{ifempty(item.display_name; "No channel")}}',
    value: '{{item.id}}',
  }));

test('the channel lookup reads up to four pages of channels and stops once it finds the channel', () => {
  const requests = requestsOf(rpcNamed('list_content_types'));
  const lookups = requests.slice(0, CHANNEL_LOOKUP_PAGES);

  expect(lookups.map((request) => (request.qs as JsonObject).page)).toEqual([1, 2, 3, 4]);
  expect(lookups[0]).not.toHaveProperty('condition');
  expect(lookups[1]).toMatchObject({ condition: '{{!temp.platform && temp.last_page >= 2}}' });
  expect(requests.at(-1)).toMatchObject({ url: '/content-types', response: { iterate: '{{first(map(body.platforms; "content_types"; "platform"; temp.platform))}}' } });
});

test('channel_network_fields returns only the chosen network fields', () => {
  const final = requestsOf(rpcNamed('channel_network_fields')).at(-1) as JsonObject;
  const fields = (final.temp as JsonObject).fields as JsonObject;

  expect(final).not.toHaveProperty('url');
  expect(Object.keys(fields).sort()).toEqual(['discord', 'pinterest', 'tiktok', 'youtube']);
  expect(JSON.stringify(fields.pinterest)).toContain('rpc://list_pinterest_boards');
  expect((final.response as JsonObject).output).toBe('{{ifempty(get(temp.fields; temp.platform); emptyarray)}}');
});

test.each([
  ['list_pinterest_boards', '/social-accounts/{{parameters.social_account_id}}/boards', '{{body.boards}}'],
  ['list_discord_channels', '/social-accounts/{{parameters.social_account_id}}/channels', '{{body.channels}}'],
  ['list_tiktok_privacy_levels', '/social-accounts/{{parameters.social_account_id}}/tiktok-creator-info', '{{body.privacy_level_options}}'],
])('%s reads the chosen channel', (name, url, iterate) => expect(requestOf(rpcNamed(name))).toMatchObject({ url, response: { iterate } }));

test('no RPC follows links.next', () => expect(JSON.stringify(app.rpcs)).not.toContain('links.next'));
