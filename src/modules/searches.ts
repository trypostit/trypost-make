import { optional, optionalList } from '@/iml.js';
import { accountInterface, accountOutput, ideaInterface, ideaOutput, labelInterface, labelOutput, postInterface, postOutput } from '@/outputs.js';
import { sampleAccount, sampleIdea, sampleLabel, samplePost } from '@/samples.js';
import type { JsonObject } from '@/types/api.js';
import { ModuleType } from '@/types/make.js';
import type { InterfaceField, ModuleDefinition, Parameter } from '@/types/make.js';

const limitField = {
  name: 'limit',
  type: 'uinteger',
  label: 'Limit',
  required: true,
  default: 10,
  help: 'The most results this module returns.',
} satisfies Parameter;

const searchField = (label: string, required: boolean): Parameter => ({ name: 'search', type: 'text', label, required });

const pagedSearch = (url: string, qs: JsonObject, iterate: JsonObject | string, output: JsonObject): JsonObject => ({
  url,
  method: 'GET',
  qs: { ...qs, page: 1 },
  pagination: { qs: { page: '{{pagination.page}}' }, condition: '{{body.meta.current_page < body.meta.last_page}}' },
  response: { limit: '{{parameters.limit}}', iterate, output },
});

const matching = (condition: string): JsonObject => ({ container: '{{body.data}}', condition });

const search = (
  module: Omit<ModuleDefinition, 'typeId' | 'parameters' | 'crud' | 'interface'> & { interface: InterfaceField[] },
): ModuleDefinition => ({ ...module, typeId: ModuleType.Search, crud: 'read', parameters: [] });

const statusField: Parameter = {
  name: 'status',
  type: 'select',
  label: 'Status',
  options: [
    { label: 'Draft', value: 'draft' },
    { label: 'Awaiting approval', value: 'pending_approval' },
    { label: 'Scheduled', value: 'scheduled' },
    { label: 'Publishing', value: 'publishing' },
    { label: 'Published', value: 'published' },
    { label: 'Failed', value: 'failed' },
  ],
};

export const searches: ModuleDefinition[] = [
  search({
    name: 'search_posts',
    label: 'Search Posts',
    description: 'Finds posts by text, status or channel: posts without a date first, then the latest by date.',
    api: pagedSearch(
      '/posts',
      { search: optional('parameters.search'), status: optional('parameters.status'), 'channels[]': optionalList('parameters.channels') },
      '{{body.data}}',
      postOutput('rest', 'item'),
    ),
    expect: [
      searchField('Text', false),
      statusField,
      { name: 'channels', type: 'select', label: 'Channels', multiple: true, mode: 'edit', options: 'rpc://list_channels' },
      limitField,
    ],
    interface: postInterface,
    samples: samplePost,
  }),
  search({
    name: 'search_ideas',
    label: 'Search Ideas',
    description: 'Finds ideas whose title contains a text.',
    api: pagedSearch('/ideas', {}, matching('{{contains(lower(ifempty(item.title; "")); lower(parameters.search))}}'), ideaOutput('item')),
    expect: [searchField('Title Contains', true), limitField],
    interface: ideaInterface,
    samples: sampleIdea,
  }),
  search({
    name: 'search_social_accounts',
    label: 'Search Social Accounts',
    description: 'Finds connected social accounts by name or username.',
    api: pagedSearch(
      '/social-accounts',
      {},
      matching('{{contains(lower(ifempty(item.display_name; "")); lower(parameters.search)) || contains(lower(ifempty(item.username; "")); lower(parameters.search))}}'),
      accountOutput('item'),
    ),
    expect: [searchField('Name or Username', true), limitField],
    interface: accountInterface,
    samples: sampleAccount,
  }),
  search({
    name: 'search_labels',
    label: 'Search Labels',
    description: 'Finds labels by name.',
    api: pagedSearch('/labels', {}, matching('{{contains(lower(item.name); lower(parameters.search))}}'), labelOutput('item')),
    expect: [searchField('Name Contains', true), limitField],
    interface: labelInterface,
    samples: sampleLabel,
  }),
];
