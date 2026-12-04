import { expect, test } from 'vitest';

import { app } from '@/app.js';
import { approvalActions } from '@/modules/approvalActions.js';
import { noteInterface, noteOutput, postInterface, postOutput } from '@/outputs.js';
import type { JsonObject } from '@/types/api.js';
import type { ModuleDefinition } from '@/types/make.js';

const moduleNamed = (name: string): ModuleDefinition => {
  const module = approvalActions.find((item) => item.name === name);

  if (module === undefined) {
    throw new Error(`No module ${name}`);
  }

  return module;
};

const requestOf = (name: string): JsonObject => moduleNamed(name).api as JsonObject;

test('Approve a Post keeps the requested time unless a new one or now is given', () => {
  expect(requestOf('approve_post')).toMatchObject({ url: '/posts/{{parameters.post_id}}/approve', method: 'POST', response: { output: postOutput('rest', 'body') } });
  expect(requestOf('approve_post').body).toEqual({
    publish_now: '{{if(parameters.publish_now; true; undefined)}}',
    scheduled_at: '{{if(parameters.publish_now; undefined; if(parameters.scheduled_at; formatDate(parameters.scheduled_at; "YYYY-MM-DDTHH:mm:ss[Z]"; "UTC"); undefined))}}',
  });
  expect(moduleNamed('approve_post').interface).toEqual(postInterface);
});

test('Reject a Post sends the post back to draft and outputs it', () => {
  expect(requestOf('reject_post')).toMatchObject({ url: '/posts/{{parameters.post_id}}/reject', method: 'POST', response: { output: postOutput('rest', 'body') } });
  expect(requestOf('reject_post').body).toEqual({});
});

test('Add a Note to a Post sends the text and outputs the note', () => {
  expect(requestOf('add_note_to_post')).toMatchObject({ url: '/posts/{{parameters.post_id}}/notes', method: 'POST', body: { body: '{{parameters.body}}' }, response: { output: noteOutput('body') } });
  expect(moduleNamed('add_note_to_post').expect).toEqual(expect.arrayContaining([expect.objectContaining({ name: 'body', type: 'text', required: true })]));
  expect(moduleNamed('add_note_to_post').interface).toEqual(noteInterface);
});

test('the app has the approval and note actions', () => expect(app.modules).toEqual(expect.arrayContaining(approvalActions)));
