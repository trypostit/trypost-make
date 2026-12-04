import { iml, isoDate, isoDateFromIso } from '@/iml.js';
import type { JsonObject } from '@/types/api.js';
import type { Iml, InterfaceField } from '@/types/make.js';

export type PostSource = 'rest' | 'webhook';

const dateFor = (source: PostSource): ((path: string) => Iml) => {
  if (source === 'webhook') {
    return isoDateFromIso;
  }

  return isoDate;
};

const labels = (item: string): Iml => iml(`ifempty(${item}.labels; emptyarray)`);

const labelNames = (item: string): Iml => iml(`join(map(ifempty(${item}.labels; emptyarray); "name"); ", ")`);

export const postOutput = (source: PostSource, item: string): JsonObject => {
  const date = dateFor(source);

  return {
    id: iml(`${item}.id`),
    status: iml(`${item}.status`),
    publish_status: iml(`${item}.publish_status`),
    content: iml(`ifempty(${item}.content; "")`),
    content_text: iml(`stripHTML(ifempty(${item}.content; ""))`),
    content_type: iml(`${item}.content_type`),
    channel_id: iml(`ifempty(${item}.social_account.id; ifempty(${item}.social_account_id; null))`),
    network: iml(`ifempty(${item}.social_account.platform; ${item}.platform)`),
    channel_name: iml(`ifempty(${item}.social_account.display_name; ${item}.display_name)`),
    channel_username: iml(`ifempty(${item}.social_account.username; ${item}.display_username)`),
    scheduled_at: date(`${item}.scheduled_at`),
    published_at: date(`${item}.published_at`),
    permalink: iml(`${item}.platform_url`),
    error_message: iml(`${item}.error_message`),
    labels: labels(item),
    label_names: labelNames(item),
    author_name: iml(`${item}.author.name`),
    created_at: date(`${item}.created_at`),
    updated_at: date(`${item}.updated_at`),
  };
};

export const postAwaitingApprovalOutput = (item: string): JsonObject => ({
  ...postOutput('rest', item),
  approval_requested_at: isoDate(`${item}.approval_requested_at`),
});

export const ideaOutput = (item: string): JsonObject => ({
  id: iml(`${item}.id`),
  title: iml(`${item}.title`),
  body: iml(`${item}.body`),
  idea_stage_id: iml(`${item}.idea_stage_id`),
  labels: labels(item),
  label_names: labelNames(item),
  created_at: isoDate(`${item}.created_at`),
  updated_at: isoDate(`${item}.updated_at`),
});

export const accountOutput = (item: string): JsonObject => ({
  id: iml(`${item}.id`),
  network: iml(`${item}.platform`),
  name: iml(`${item}.display_name`),
  username: iml(`${item}.username`),
  status: iml(`${item}.status`),
  has_posting_schedule: iml(`ifempty(${item}.has_posting_schedule; null)`),
  timezone: iml(`ifempty(${item}.timezone; null)`),
});

export const labelOutput = (item: string): JsonObject => ({
  id: iml(`${item}.id`),
  name: iml(`${item}.name`),
  color: iml(`${item}.color`),
});

export const noteOutput = (item: string): JsonObject => ({
  id: iml(`${item}.id`),
  post_id: iml(`${item}.post_id`),
  body: iml(`${item}.body`),
  author_name: iml(`${item}.author.name`),
  created_at: isoDate(`${item}.created_at`),
});

const labelsField: InterfaceField = {
  name: 'labels',
  type: 'array',
  label: 'Labels',
  spec: [
    { name: 'id', type: 'text', label: 'Label ID' },
    { name: 'name', type: 'text', label: 'Name' },
  ],
};

export const postInterface = [
  { name: 'id', type: 'text', label: 'Post ID' },
  { name: 'status', type: 'text', label: 'Status' },
  { name: 'publish_status', type: 'text', label: 'Publish Status' },
  { name: 'content', type: 'text', label: 'Content (HTML)' },
  { name: 'content_text', type: 'text', label: 'Content (Plain Text)' },
  { name: 'content_type', type: 'text', label: 'Post Type' },
  { name: 'channel_id', type: 'text', label: 'Channel ID' },
  { name: 'network', type: 'text', label: 'Network' },
  { name: 'channel_name', type: 'text', label: 'Channel Name' },
  { name: 'channel_username', type: 'text', label: 'Channel Username' },
  { name: 'scheduled_at', type: 'date', label: 'Scheduled At' },
  { name: 'published_at', type: 'date', label: 'Published At' },
  { name: 'permalink', type: 'url', label: 'Permalink' },
  { name: 'error_message', type: 'text', label: 'Error Message' },
  labelsField,
  { name: 'label_names', type: 'text', label: 'Label Names' },
  { name: 'author_name', type: 'text', label: 'Author Name' },
  { name: 'created_at', type: 'date', label: 'Created At' },
  { name: 'updated_at', type: 'date', label: 'Updated At' },
] satisfies InterfaceField[];

export const postAwaitingApprovalInterface = [
  ...postInterface,
  { name: 'approval_requested_at', type: 'date', label: 'Approval Requested At' },
] satisfies InterfaceField[];

export const ideaInterface = [
  { name: 'id', type: 'text', label: 'Idea ID' },
  { name: 'title', type: 'text', label: 'Title' },
  { name: 'body', type: 'text', label: 'Body (HTML)' },
  { name: 'idea_stage_id', type: 'text', label: 'Stage ID' },
  labelsField,
  { name: 'label_names', type: 'text', label: 'Label Names' },
  { name: 'created_at', type: 'date', label: 'Created At' },
  { name: 'updated_at', type: 'date', label: 'Updated At' },
] satisfies InterfaceField[];

export const accountInterface = [
  { name: 'id', type: 'text', label: 'Social Account ID' },
  { name: 'network', type: 'text', label: 'Network' },
  { name: 'name', type: 'text', label: 'Name' },
  { name: 'username', type: 'text', label: 'Username' },
  { name: 'status', type: 'text', label: 'Status' },
  { name: 'has_posting_schedule', type: 'boolean', label: 'Has Posting Times' },
  { name: 'timezone', type: 'text', label: 'Time Zone' },
] satisfies InterfaceField[];

export const labelInterface = [
  { name: 'id', type: 'text', label: 'Label ID' },
  { name: 'name', type: 'text', label: 'Name' },
  { name: 'color', type: 'text', label: 'Color' },
] satisfies InterfaceField[];

export const noteInterface = [
  { name: 'id', type: 'text', label: 'Note ID' },
  { name: 'post_id', type: 'text', label: 'Post ID' },
  { name: 'body', type: 'text', label: 'Body' },
  { name: 'author_name', type: 'text', label: 'Author Name' },
  { name: 'created_at', type: 'date', label: 'Created At' },
] satisfies InterfaceField[];
