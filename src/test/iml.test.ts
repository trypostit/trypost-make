import { expect, test } from 'vitest';

import { iml, isoDate, isoDateFromIso, optional, optionalList, utcDate } from '@/iml.js';

test('iml wraps an expression', () => expect(iml('item.id')).toBe('{{item.id}}'));

test('optional leaves an empty value out', () => expect(optional('parameters.content')).toBe('{{ifempty(parameters.content; undefined)}}'));

test('optionalList leaves an empty or all-empty list out', () =>
  expect(optionalList('parameters.labels')).toBe('{{if(length(remove(parameters.labels; "")) > 0; remove(parameters.labels; ""); undefined)}}'));

test('a REST date is parsed as UTC and a missing one stays null', () =>
  expect(isoDate('item.created_at')).toBe(
    '{{if(item.created_at; formatDate(parseDate(item.created_at; "YYYY-MM-DD HH:mm:ss"; "UTC"); "YYYY-MM-DDTHH:mm:ss.SSS[Z]"; "UTC"); null)}}',
  ));

test('a webhook date is formatted as UTC and a missing one stays null', () =>
  expect(isoDateFromIso('item.created_at')).toBe('{{if(item.created_at; formatDate(item.created_at; "YYYY-MM-DDTHH:mm:ss.SSS[Z]"; "UTC"); null)}}'));

test('a date parameter is sent as ISO 8601 UTC', () =>
  expect(utcDate('parameters.scheduled_at')).toBe(
    '{{if(parameters.scheduled_at; formatDate(parameters.scheduled_at; "YYYY-MM-DDTHH:mm:ss[Z]"; "UTC"); undefined)}}',
  ));
