import { expect, test } from 'vitest';

import { app } from '@/app.js';
import { optional, optionalList } from '@/iml.js';
import { ideaActions } from '@/modules/ideaActions.js';
import { ideaInterface, ideaOutput, labelInterface, labelOutput } from '@/outputs.js';
import type { JsonObject } from '@/types/api.js';
import type { ModuleDefinition } from '@/types/make.js';

const moduleNamed = (name: string): ModuleDefinition => {
  const module = ideaActions.find((item) => item.name === name);

  if (module === undefined) {
    throw new Error(`No module ${name}`);
  }

  return module;
};

const requestOf = (name: string): JsonObject => moduleNamed(name).api as JsonObject;

const ideaBody = { title: optional('parameters.title'), body: optional('parameters.body'), idea_stage_id: optional('parameters.idea_stage_id'), label_ids: optionalList('parameters.label_ids') };

test('Create an Idea leaves empty fields out and outputs the idea', () => {
  expect(requestOf('create_idea')).toEqual({ url: '/ideas', method: 'POST', body: ideaBody, response: { output: ideaOutput('body') } });
  expect(moduleNamed('create_idea').interface).toEqual(ideaInterface);
});

test('Update an Idea changes only the fields given', () =>
  expect(requestOf('update_idea')).toEqual({ url: '/ideas/{{parameters.idea_id}}', method: 'PUT', body: ideaBody, response: { output: ideaOutput('body') } }));

test('Move an Idea to a Stage sends only the stage', () =>
  expect(requestOf('move_idea_to_stage')).toMatchObject({ url: '/ideas/{{parameters.idea_id}}', method: 'PUT', body: { idea_stage_id: '{{parameters.idea_stage_id}}' } }));

test('Delete an Idea outputs the deleted id', () =>
  expect(requestOf('delete_idea')).toMatchObject({ url: '/ideas/{{parameters.idea_id}}', method: 'DELETE', response: { output: { id: '{{parameters.idea_id}}' } } }));

test('Create a Label defaults the color and checks it is a hex color', () => {
  expect(requestOf('create_label')).toEqual({ url: '/labels', method: 'POST', body: { name: '{{parameters.name}}', color: '{{ifempty(parameters.color; "#6366F1")}}' }, response: { output: labelOutput('body') } });
  expect(moduleNamed('create_label').expect).toEqual(
    expect.arrayContaining([expect.objectContaining({ name: 'color', default: '#6366F1', validate: { pattern: '^#[0-9A-Fa-f]{6}$' } })]),
  );
  expect(moduleNamed('create_label').interface).toEqual(labelInterface);
});

test('every idea id field is a mappable dropdown', () => {
  for (const name of ['update_idea', 'move_idea_to_stage', 'delete_idea']) {
    expect(moduleNamed(name).expect[0]).toMatchObject({ name: 'idea_id', type: 'select', mode: 'edit', options: 'rpc://list_ideas', required: true });
  }
});

test('the app has the idea and label actions', () => expect(app.modules).toEqual(expect.arrayContaining(ideaActions)));
