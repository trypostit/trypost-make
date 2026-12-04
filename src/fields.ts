import { optional, optionalList, utcDate } from '@/iml.js';
import type { JsonObject } from '@/types/api.js';
import type { Parameter } from '@/types/make.js';

export const NETWORK_META_KEYS = ['board_id', 'channel_id', 'privacy_level', 'title'] as const;

const MAX_MEDIA_URLS = 10;

export const channelField: Parameter = {
  name: 'social_account_id',
  type: 'select',
  label: 'Channel',
  required: true,
  options: { store: 'rpc://list_channels', nested: 'rpc://channel_network_fields' },
  help: 'The connected social account to post on.',
};

export const destinationsField: Parameter = {
  name: 'destinations',
  type: 'array',
  label: 'Channels',
  required: true,
  spec: [{ name: 'social_account_id', type: 'select', label: 'Channel', required: true, options: 'rpc://list_channels' }],
  help: 'One row per channel. The same post is created on each.',
};

export const postIdField: Parameter = {
  name: 'post_id',
  type: 'select',
  label: 'Post ID',
  required: true,
  mode: 'edit',
  options: 'rpc://list_posts',
  help: 'Pick a post, or map the ID from a TryPost trigger or Search Posts.',
};

export const labelsField: Parameter = { name: 'label_ids', type: 'select', label: 'Labels', multiple: true, options: 'rpc://list_labels' };

const mediaItemSpec: Parameter[] = [
  { name: 'url', type: 'url', label: 'URL', required: true },
  { name: 'alt', type: 'text', label: 'Alt Text' },
];

export const mediaField: Parameter = {
  name: 'media',
  type: 'array',
  label: 'Media',
  spec: mediaItemSpec,
  help: 'Public URLs of images, videos or PDFs, in order. TryPost downloads them.',
};

export const attachMediaField: Parameter = { ...mediaField, required: true, validate: { minItems: 1, maxItems: MAX_MEDIA_URLS }, help: `Up to ${MAX_MEDIA_URLS} public URLs of images, videos or PDFs. TryPost downloads them.` };

export const metaJsonField: Parameter = {
  name: 'meta_json',
  type: 'text',
  label: 'Network Settings (JSON)',
  multiline: true,
  advanced: true,
  help: 'Advanced. Settings for the channel network, such as polls, thread replies or a first comment. The value must be a JSON object. See [network settings](https://docs.trypost.it/api-reference/posts/create-post).',
};

export const contentField: Parameter = { name: 'content', type: 'text', label: 'Text', multiline: true, help: 'The post text. HTML is kept.' };

export const contentTypeField: Parameter = {
  name: 'content_type',
  type: 'select',
  label: 'Post Type',
  options: 'rpc://list_content_types',
  help: 'Leave empty to let TryPost choose it from the media.',
};

const scheduleFields: Parameter[] = [
  {
    name: 'schedule_mode',
    type: 'select',
    label: 'When',
    required: true,
    default: 'date',
    options: [
      { label: 'At a date and time', value: 'date', nested: [{ name: 'scheduled_at', type: 'date', label: 'Scheduled At', required: true, time: true }] },
      {
        label: "Add to the channel's queue",
        value: 'queue',
        nested: [
          {
            name: 'queue',
            type: 'select',
            label: 'Queue Position',
            required: true,
            default: 'next',
            options: [
              { label: 'Next free posting time', value: 'next' },
              { label: 'Top of the queue', value: 'top' },
            ],
            help: 'The channel needs posting times set in TryPost.',
          },
        ],
      },
    ],
  },
];

export const statusField: Parameter = {
  name: 'status',
  type: 'select',
  label: 'Action',
  required: true,
  default: 'draft',
  options: [
    { label: 'Save as draft', value: 'draft' },
    { label: 'Schedule', value: 'scheduled', nested: scheduleFields },
    { label: 'Publish now', value: 'publishing' },
  ],
};

export const optionalStatusField: Parameter = { ...statusField, required: false, default: undefined };

export const networkMetaTemp = (): JsonObject => ({
  network_meta: Object.fromEntries(NETWORK_META_KEYS.map((key) => [key, optional(`parameters.${key}`)])),
});

const META =
  '{{if(parameters.meta_json; toCollection(merge(toArray(parseJSON(parameters.meta_json)); toArray(temp.network_meta)); "key"; "value"); temp.network_meta)}}';

export const postBody = (): JsonObject => ({
  social_account_id: '{{parameters.social_account_id}}',
  status: '{{parameters.status}}',
  content: optional('parameters.content'),
  content_type: optional('parameters.content_type'),
  label_ids: optionalList('parameters.label_ids'),
  queue: optional('parameters.queue'),
  scheduled_at: utcDate('parameters.scheduled_at'),
  media: '{{if(length(parameters.media) > 0; parameters.media; undefined)}}',
  meta: META,
});
