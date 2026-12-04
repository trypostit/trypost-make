import { ModuleType } from '@/types/make.js';
import type { InterfaceField, ModuleDefinition, Parameter } from '@/types/make.js';

const keyValueSpec: Parameter[] = [
  { name: 'key', type: 'text', label: 'Key', required: true },
  { name: 'value', type: 'text', label: 'Value' },
];

export const universal: ModuleDefinition = {
  name: 'make_an_api_call',
  typeId: ModuleType.Universal,
  label: 'Make an API Call',
  description: 'Calls any TryPost API endpoint with your connection.',
  api: {
    url: '{{parameters.url}}',
    method: '{{parameters.method}}',
    headers: { '{{...}}': '{{toCollection(parameters.headers; "key"; "value")}}' },
    qs: { '{{...}}': '{{toCollection(parameters.qs; "key"; "value")}}' },
    body: '{{parameters.body}}',
    response: { output: { body: '{{body}}', headers: '{{headers}}', statusCode: '{{statusCode}}' } },
  },
  parameters: [],
  expect: [
    {
      name: 'url',
      type: 'text',
      label: 'URL',
      required: true,
      validate: { pattern: '^/' },
      help: 'Path after https://app.trypost.it/api, e.g. /posts. See the [API reference](https://docs.trypost.it/api-reference/introduction).',
    },
    {
      name: 'method',
      type: 'select',
      label: 'Method',
      required: true,
      default: 'GET',
      options: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE'].map((method) => ({ label: method, value: method })),
    },
    { name: 'headers', type: 'array', label: 'Headers', spec: keyValueSpec, help: 'The API key is added for you.' },
    { name: 'qs', type: 'array', label: 'Query String', spec: keyValueSpec },
    { name: 'body', type: 'any', label: 'Body', help: 'A JSON body for POST, PUT and PATCH.' },
  ] satisfies Parameter[],
  interface: [
    { name: 'body', type: 'any', label: 'Body' },
    { name: 'headers', type: 'collection', label: 'Headers' },
    { name: 'statusCode', type: 'number', label: 'Status Code' },
  ] satisfies InterfaceField[],
  samples: {},
};
