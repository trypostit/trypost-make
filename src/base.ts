import type { JsonObject } from '@/types/api.js';

const CLOUD_API_URL = 'https://app.trypost.it/api';

export const apiBaseUrl = (): string => process.env.TRYPOST_API_URL ?? CLOUD_API_URL;

export const sanitizedLog: JsonObject = { sanitize: ['request.headers.authorization'] };

const withTryPostMessage = (message: string): string => `${message}{{if(body.message; " " + body.message; "")}}`;

export const errorResponse: JsonObject = {
  message: '[{{statusCode}}] {{ifempty(body.message; "TryPost could not complete the request.")}}',
  '401': { type: 'InvalidAccessTokenError', message: withTryPostMessage('The API key is not valid. Create a new one in TryPost and reconnect.') },
  '402': { type: 'InvalidConfigurationError', message: withTryPostMessage('The workspace has no active subscription.') },
  '403': { type: 'InvalidConfigurationError', message: withTryPostMessage("The API key's user is not a workspace admin.") },
  '422': {
    type: 'DataError',
    message: '{{ifempty(join(flatten(map(toArray(body.errors); "value")); " "); body.message)}}',
  },
};

export const base: JsonObject = {
  baseUrl: apiBaseUrl(),
  headers: { Authorization: 'Bearer {{connection.apiKey}}', Accept: 'application/json' },
  log: sanitizedLog,
  response: { error: errorResponse },
};
