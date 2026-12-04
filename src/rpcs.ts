import type { JsonObject } from '@/types/api.js';
import type { Parameter, RpcDefinition } from '@/types/make.js';

export const CHANNEL_LOOKUP_PAGES = 4;

const LONG_LIST_LIMIT = 500;

const RECENT_LIST_LIMIT = 100;

const pagedList = (url: string, limit: number, output: JsonObject): JsonObject => ({
  url,
  method: 'GET',
  qs: { page: 1 },
  pagination: { qs: { page: '{{pagination.page}}' }, condition: '{{body.meta.current_page < body.meta.last_page}}' },
  response: { limit, iterate: '{{body.data}}', output },
});

const channelLookupPage = (page: number): JsonObject => {
  const request: JsonObject = {
    url: '/social-accounts',
    method: 'GET',
    qs: { page },
    response: {
      temp: {
        platform: '{{ifempty(temp.platform; first(map(body.data; "platform"; "id"; parameters.social_account_id)))}}',
        last_page: '{{body.meta.last_page}}',
      },
    },
  };

  if (page === 1) {
    return request;
  }

  return { ...request, condition: `{{!temp.platform && temp.last_page >= ${page}}}` };
};

const channelLookup = (): JsonObject[] => Array.from({ length: CHANNEL_LOOKUP_PAGES }, (_, index) => channelLookupPage(index + 1));

const channelRequest = (path: string, iterate: string, output: JsonObject): JsonObject => ({
  url: `/social-accounts/{{parameters.social_account_id}}/${path}`,
  method: 'GET',
  response: { iterate, output },
});

const networkFields: Record<string, Parameter[]> = {
  pinterest: [
    { name: 'board_id', type: 'select', label: 'Pinterest Board', required: true, mode: 'edit', options: 'rpc://list_pinterest_boards' },
  ],
  discord: [
    { name: 'channel_id', type: 'select', label: 'Discord Channel', required: true, mode: 'edit', options: 'rpc://list_discord_channels' },
  ],
  tiktok: [
    { name: 'privacy_level', type: 'select', label: 'TikTok Privacy', required: true, mode: 'edit', options: 'rpc://list_tiktok_privacy_levels' },
  ],
  youtube: [{ name: 'title', type: 'text', label: 'YouTube Title', help: 'Defaults to the first line of the text.' }],
};

export const rpcs: RpcDefinition[] = [
  {
    name: 'list_channels',
    label: 'List Channels',
    api: pagedList('/social-accounts', LONG_LIST_LIMIT, { label: '{{item.display_name}} ({{item.platform}})', value: '{{item.id}}' }),
    parameters: [],
  },
  {
    name: 'list_labels',
    label: 'List Labels',
    api: pagedList('/labels', LONG_LIST_LIMIT, { label: '{{item.name}}', value: '{{item.id}}' }),
    parameters: [],
  },
  {
    name: 'list_idea_stages',
    label: 'List Idea Stages',
    api: { url: '/idea-stages', method: 'GET', response: { iterate: '{{body}}', output: { label: '{{item.name}}', value: '{{item.id}}' } } },
    parameters: [],
  },
  {
    name: 'list_ideas',
    label: 'List Ideas',
    api: pagedList('/ideas', RECENT_LIST_LIMIT, { label: '{{ifempty(item.title; item.id)}}', value: '{{item.id}}' }),
    parameters: [],
  },
  {
    name: 'list_posts',
    label: 'List Posts',
    api: pagedList('/posts', RECENT_LIST_LIMIT, {
      label: '{{substring(stripHTML(ifempty(item.content; "")); 0; 60)}} · {{ifempty(item.display_name; "No channel")}}',
      value: '{{item.id}}',
    }),
    parameters: [],
  },
  {
    name: 'list_content_types',
    label: 'List Post Types',
    api: [
      ...channelLookup(),
      {
        url: '/content-types',
        method: 'GET',
        response: {
          iterate: '{{first(map(body.platforms; "content_types"; "platform"; temp.platform))}}',
          output: { label: '{{item.label}}', value: '{{item.value}}' },
        },
      },
    ],
    parameters: [],
  },
  {
    name: 'list_pinterest_boards',
    label: 'List Pinterest Boards',
    api: channelRequest('boards', '{{body.boards}}', { label: '{{item.name}}', value: '{{item.id}}' }),
    parameters: [],
  },
  {
    name: 'list_discord_channels',
    label: 'List Discord Channels',
    api: channelRequest('channels', '{{body.channels}}', { label: '#{{item.name}}', value: '{{item.id}}' }),
    parameters: [],
  },
  {
    name: 'list_tiktok_privacy_levels',
    label: 'List TikTok Privacy Levels',
    api: channelRequest('tiktok-creator-info', '{{body.privacy_level_options}}', {
      label: '{{capitalize(lower(replace(item; "/_/g"; " ")))}}',
      value: '{{item}}',
    }),
    parameters: [],
  },
  {
    name: 'channel_network_fields',
    label: 'Channel Network Fields',
    api: [...channelLookup(), { temp: { fields: networkFields }, response: { output: '{{ifempty(get(temp.fields; temp.platform); emptyarray)}}' } }],
    parameters: [],
  },
];
