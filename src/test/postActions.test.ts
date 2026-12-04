import { expect, test } from 'vitest';

import { app } from '@/app.js';
import { metaJsonField, postBody, statusField } from '@/fields.js';
import { optional, optionalList, utcDate } from '@/iml.js';
import { postActions } from '@/modules/postActions.js';
import { postInterface, postOutput } from '@/outputs.js';
import type { JsonObject } from '@/types/api.js';
import { ModuleType } from '@/types/make.js';
import type { ModuleDefinition } from '@/types/make.js';

const moduleNamed = (name: string): ModuleDefinition => {
  const module = postActions.find((item) => item.name === name);

  if (module === undefined) {
    throw new Error(`No module ${name}`);
  }

  return module;
};

const requestOf = (name: string): JsonObject => {
  const api = moduleNamed(name).api;

  if (Array.isArray(api)) {
    throw new Error(`${name} is a request chain`);
  }

  return api;
};

test('Create a Post sends the composed body and outputs the shared post', () => {
  const module = moduleNamed('create_post');

  expect(module.typeId).toBe(ModuleType.Action);
  expect(module.crud).toBe('create');
  expect(requestOf('create_post')).toMatchObject({ url: '/posts', method: 'POST', body: postBody(), response: { output: postOutput('rest', 'body') } });
  expect(module.interface).toEqual(postInterface);
});

test('every optional value is left out when empty', () => {
  const body = postBody();

  for (const key of ['content', 'content_type', 'queue']) {
    expect(body[key]).toBe(optional(`parameters.${key}`));
  }

  expect(body.label_ids).toBe(optionalList('parameters.label_ids'));
  expect(body.media).toBe('{{if(length(parameters.media) > 0; parameters.media; undefined)}}');
});

test('a scheduled time is sent as UTC', () => expect(postBody().scheduled_at).toBe(utcDate('parameters.scheduled_at')));

test('the time and queue position only appear when scheduling', () => {
  const schedule = (statusField.options as { value: string; nested?: unknown }[]).find((option) => option.value === 'scheduled');

  expect(JSON.stringify(schedule?.nested)).toContain('"name":"scheduled_at"');
  expect(JSON.stringify(schedule?.nested)).toContain('"name":"queue"');
});

test('the chosen network fields win over the same keys in Network Settings (JSON)', () => {
  const create = requestOf('create_post');

  expect(create.temp).toEqual({
    network_meta: {
      board_id: optional('parameters.board_id'),
      channel_id: optional('parameters.channel_id'),
      privacy_level: optional('parameters.privacy_level'),
      title: optional('parameters.title'),
    },
  });
  expect(postBody().meta).toBe(
    '{{if(parameters.meta_json; toCollection(merge(toArray(parseJSON(parameters.meta_json)); toArray(temp.network_meta)); "key"; "value"); temp.network_meta)}}',
  );
});

test('Network Settings (JSON) says it takes a JSON object', () => expect(metaJsonField.help).toContain('must be a JSON object'));

test('Update a Post never sends an empty text and keeps fields not given', () => {
  const update = requestOf('update_post');
  const body = update.body as JsonObject;

  expect(update).toMatchObject({ url: '/posts/{{parameters.post_id}}', method: 'PUT' });
  expect(body.content).toBe(optional('parameters.content'));
  expect(body.status).toBe(optional('parameters.status'));
  expect(body).not.toHaveProperty('social_account_id');
});

test('Create Posts on Several Channels sends one destination per channel and outputs each post', () => {
  const batch = requestOf('create_posts_on_several_channels');

  expect(batch).toMatchObject({ url: '/posts/batch', method: 'POST', body: { destinations: '{{parameters.destinations}}' }, response: { iterate: '{{body.posts}}', output: postOutput('rest', 'item') } });
  expect(batch.body).not.toHaveProperty('meta');
});

test('Delete a Post outputs the deleted id', () =>
  expect(requestOf('delete_post')).toMatchObject({ url: '/posts/{{parameters.post_id}}', method: 'DELETE', response: { output: { id: '{{parameters.post_id}}' } } }));

test('Attach Media to a Post sends up to 10 URLs and lists the ones TryPost could not add', () => {
  const attach = requestOf('attach_media_to_post');

  expect(attach).toMatchObject({ url: '/posts/{{parameters.post_id}}/media/from-url', method: 'POST', body: { urls: '{{parameters.media}}' } });
  expect(attach.response).toMatchObject({ output: { ...postOutput('rest', 'body.post'), attached_count: '{{body.attached_count}}', failed_urls: '{{body.failed_urls}}' } });
  expect(JSON.stringify(moduleNamed('attach_media_to_post').expect)).toContain('"maxItems":10');
});

test('every post id field is a mappable dropdown', () => {
  for (const name of ['update_post', 'delete_post', 'attach_media_to_post']) {
    expect(moduleNamed(name).expect[0]).toMatchObject({ name: 'post_id', type: 'select', mode: 'edit', options: 'rpc://list_posts', required: true });
  }
});

test('the app has the post actions', () => expect(app.modules).toEqual(expect.arrayContaining(postActions)));
