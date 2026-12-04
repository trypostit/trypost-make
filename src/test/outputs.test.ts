import { expect, test } from 'vitest';

import { isoDate, isoDateFromIso } from '@/iml.js';
import {
  accountInterface,
  accountOutput,
  ideaInterface,
  ideaOutput,
  labelInterface,
  labelOutput,
  noteInterface,
  noteOutput,
  postAwaitingApprovalInterface,
  postAwaitingApprovalOutput,
  postInterface,
  postOutput,
} from '@/outputs.js';
import { sampleAccount, sampleIdea, sampleLabel, sampleNote, samplePost, samplePostAwaitingApproval } from '@/samples.js';
import { validateSection } from '@/test/schema.js';

test('a REST date is parsed as UTC and a webhook date read as ISO', () => {
  expect(postOutput('rest', 'item').scheduled_at).toBe(isoDate('item.scheduled_at'));
  expect(postOutput('webhook', 'item').scheduled_at).toBe(isoDateFromIso('item.scheduled_at'));
});

test('the channel id falls back to social_account_id', () =>
  expect(postOutput('webhook', 'item').channel_id).toBe('{{ifempty(item.social_account.id; ifempty(item.social_account_id; null))}}'));

test.each([
  ['post', postOutput('rest', 'item'), postInterface, samplePost],
  ['awaiting approval', postAwaitingApprovalOutput('item'), postAwaitingApprovalInterface, samplePostAwaitingApproval],
  ['idea', ideaOutput('item'), ideaInterface, sampleIdea],
  ['account', accountOutput('item'), accountInterface, sampleAccount],
  ['label', labelOutput('item'), labelInterface, sampleLabel],
  ['note', noteOutput('item'), noteInterface, sampleNote],
])('%s output, interface and sample have the same keys', (_name, output, fields, sample) => {
  const keys = Object.keys(output).sort();

  expect(fields.map((field) => field.name).sort()).toEqual(keys);
  expect(Object.keys(sample).sort()).toEqual(keys);
  expect(validateSection('parameters', fields)).toEqual([]);
});

test('post output keys are exactly the Zapier post keys', () => expect(Object.keys(postOutput('rest', 'item'))).toEqual(Object.keys(samplePost)));
