import { apiBaseUrl, errorResponse, sanitizedLog } from '@/base.js';
import type { ConnectionDefinition, Parameter } from '@/types/make.js';

export const connection: ConnectionDefinition = {
  label: 'TryPost',
  api: {
    url: `${apiBaseUrl()}/workspace`,
    method: 'GET',
    headers: { Authorization: 'Bearer {{parameters.apiKey}}', Accept: 'application/json' },
    log: sanitizedLog,
    response: { metadata: { type: 'text', value: '{{body.name}}' }, error: errorResponse },
  },
  parameters: [
    {
      name: 'apiKey',
      type: 'password',
      label: 'API Key',
      required: true,
      help: 'Create one in TryPost under Settings > Integrations > API. The key must belong to an admin of the workspace.',
    },
  ] satisfies Parameter[],
};
