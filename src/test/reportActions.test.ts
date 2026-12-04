import { expect, test } from 'vitest';

import { app } from '@/app.js';
import { DOCUMENTED_SUMMARIES, reportActions } from '@/modules/reportActions.js';
import { SNAPSHOT_COUNTS } from '@/types/analytics.js';
import type { JsonObject } from '@/types/api.js';
import type { ModuleDefinition } from '@/types/make.js';

const moduleNamed = (name: string): ModuleDefinition => {
  const module = reportActions.find((item) => item.name === name);

  if (module === undefined) {
    throw new Error(`No module ${name}`);
  }

  return module;
};

const requestOf = (name: string): JsonObject => moduleNamed(name).api as JsonObject;

const outputOf = (name: string): JsonObject => (requestOf(name).response as JsonObject).output as JsonObject;

test('Get Post Metrics reads the post metrics and keeps the full response in raw', () => {
  expect(requestOf('get_post_metrics')).toMatchObject({ url: '/posts/{{parameters.post_id}}/metrics', method: 'GET' });
  expect(outputOf('get_post_metrics')).toMatchObject({ available: '{{!body.metrics.unsupported}}', reason: '{{body.metrics.reason}}', raw: '{{body.metrics}}' });
});

test('every snapshot count is output and null when the network has none', () => {
  for (const key of SNAPSHOT_COUNTS) {
    expect(outputOf('get_post_metrics')[key]).toBe(`{{ifempty(body.metrics.snapshot.${key}; null)}}`);
  }
});

test('metrics output, interface and sample have the same keys', () => {
  const keys = Object.keys(outputOf('get_post_metrics')).sort();

  expect(moduleNamed('get_post_metrics').interface.map((field) => field.name).sort()).toEqual(keys);
  expect(Object.keys(moduleNamed('get_post_metrics').samples).sort()).toEqual(keys);
});

test('analytics declares value, previous and change for every documented summary', () => {
  const names = moduleNamed('get_workspace_analytics').interface.map((field) => field.name);

  expect(DOCUMENTED_SUMMARIES).toHaveLength(17);

  for (const name of DOCUMENTED_SUMMARIES) {
    for (const suffix of ['value', 'previous', 'change']) {
      expect(names).toContain(`${name}_${suffix}`);
      expect(outputOf('get_workspace_analytics')[`${name}_${suffix}`]).toBe(`{{body.summary.${name}.${suffix}}}`);
    }
  }
});

test('analytics sends the range and the optional filters', () =>
  expect(requestOf('get_workspace_analytics')).toMatchObject({
    url: '/analytics',
    method: 'GET',
    qs: { range: '{{parameters.range}}', 'channels[]': '{{ifempty(parameters.channels; undefined)}}', 'labels[]': '{{ifempty(parameters.labels; undefined)}}' },
  }));

test('a channel filter that is not a TryPost channel id is refused', () => {
  const response = requestOf('get_workspace_analytics').response as JsonObject;

  expect(response.valid).toContain('join(ifempty(parameters.channels; emptyarray); ",")');
  expect(JSON.stringify(response.error)).toContain('is not a TryPost channel ID');
});

test('the app has the report actions', () => expect(app.modules).toEqual(expect.arrayContaining(reportActions)));
