import { expect, test } from 'vitest';

import { app } from '@/app.js';
import { base, errorResponse } from '@/base.js';
import { connection } from '@/connection.js';
import type { JsonObject } from '@/types/api.js';

test('base sends the key as a bearer token and hides it in logs', () => {
  expect(base.baseUrl).toBe('https://app.trypost.it/api');
  expect(base.headers).toEqual({ Authorization: 'Bearer {{connection.apiKey}}', Accept: 'application/json' });
  expect(base.log).toEqual({ sanitize: ['request.headers.authorization'] });
  expect(base.response).toEqual({ error: errorResponse });
});

test.each([
  [401, 'InvalidAccessTokenError'],
  [402, 'InvalidConfigurationError'],
  [403, 'InvalidConfigurationError'],
  [422, 'DataError'],
])('status %i maps to %s', (status, type) => expect(errorResponse[String(status)]).toMatchObject({ type }));

test('402 and 403 say what to fix', () => {
  expect((errorResponse['402'] as JsonObject).message).toContain('The workspace has no active subscription.');
  expect((errorResponse['403'] as JsonObject).message).toContain("The API key's user is not a workspace admin.");
});

test('429 and 5xx keep Make defaults', () => {
  expect(errorResponse).not.toHaveProperty('429');
  expect(errorResponse).not.toHaveProperty('500');
});

test('422 lists each field error', () => expect((errorResponse['422'] as JsonObject).message).toContain('body.errors'));

test('the connection validates the key against GET /workspace and names itself after the workspace', () => {
  expect(connection.api).toMatchObject({
    url: 'https://app.trypost.it/api/workspace',
    method: 'GET',
    headers: { Authorization: 'Bearer {{parameters.apiKey}}', Accept: 'application/json' },
    log: { sanitize: ['request.headers.authorization'] },
  });
  expect(connection.api.response).toMatchObject({ metadata: { type: 'text', value: '{{body.name}}' }, error: errorResponse });
  expect(connection.parameters).toEqual([
    { name: 'apiKey', type: 'password', label: 'API Key', required: true, help: expect.stringContaining('Settings') },
  ]);
});

test('the app uses this base and connection', () => {
  expect(app.base).toBe(base);
  expect(app.connection).toBe(connection);
});
