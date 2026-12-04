import { errorResponse } from '@/base.js';
import { postIdField } from '@/fields.js';
import { samplePost } from '@/samples.js';
import { SNAPSHOT_COUNTS } from '@/types/analytics.js';
import type { JsonObject } from '@/types/api.js';
import { ModuleType } from '@/types/make.js';
import type { InterfaceField, ModuleDefinition, Parameter } from '@/types/make.js';

export const DOCUMENTED_SUMMARIES = [
  'posts',
  'followers',
  'net_followers',
  'reactions',
  'comments',
  'engagement_rate',
  'views',
  'impressions',
  'clicks',
  'reposts',
  'quotes',
  'reach',
  'shares',
  'saves',
  'watch_time_minutes',
  'average_watch_time_seconds',
  'follows_gained',
] as const;

const SUMMARY_PARTS = ['value', 'previous', 'change'] as const;

const UUID_LIST = '/[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}(,|$)/gi';

const humanize = (name: string): string => {
  const words = name.split('_').join(' ');

  return `${words.charAt(0).toUpperCase()}${words.slice(1)}`;
};

const metricsOutput: JsonObject = {
  post_id: '{{body.post_id}}',
  network: '{{body.platform}}',
  publish_status: '{{body.publish_status}}',
  permalink: '{{body.platform_url}}',
  available: '{{!body.metrics.unsupported}}',
  reason: '{{body.metrics.reason}}',
  ...Object.fromEntries(SNAPSHOT_COUNTS.map((key) => [key, `{{ifempty(body.metrics.snapshot.${key}; null)}}`])),
  raw: '{{body.metrics}}',
};

const metricsInterface = [
  { name: 'post_id', type: 'text', label: 'Post ID' },
  { name: 'network', type: 'text', label: 'Network' },
  { name: 'publish_status', type: 'text', label: 'Publish Status' },
  { name: 'permalink', type: 'url', label: 'Permalink' },
  { name: 'available', type: 'boolean', label: 'Metrics Available' },
  { name: 'reason', type: 'text', label: 'Why Not Available' },
  ...SNAPSHOT_COUNTS.map((key): InterfaceField => ({ name: key, type: 'number', label: humanize(key) })),
  { name: 'raw', type: 'any', label: 'All Metrics' },
] satisfies InterfaceField[];

const metricsSample: JsonObject = {
  post_id: samplePost.id,
  network: 'linkedin',
  publish_status: 'published',
  permalink: samplePost.permalink,
  available: true,
  reason: null,
  ...Object.fromEntries(SNAPSHOT_COUNTS.map((key) => [key, null])),
  reactions_count: 42,
  comments_count: 5,
  impressions_count: 3120,
  raw: { available: true, reason: null, snapshot: { reactions_count: 42, comments_count: 5, impressions_count: 3120 }, metrics: { impressions: { value: 3120 } } },
};

const summaryKeys = DOCUMENTED_SUMMARIES.flatMap((name) => SUMMARY_PARTS.map((part) => ({ name, part })));

const analyticsOutput: JsonObject = {
  start: '{{body.range.start}}',
  end: '{{body.range.end}}',
  ...Object.fromEntries(summaryKeys.map(({ name, part }) => [`${name}_${part}`, `{{body.summary.${name}.${part}}}`])),
  top_posts: '{{body.top_posts}}',
  raw: '{{body}}',
};

const analyticsInterface = [
  { name: 'start', type: 'text', label: 'Start Date' },
  { name: 'end', type: 'text', label: 'End Date' },
  ...summaryKeys.map(({ name, part }): InterfaceField => ({ name: `${name}_${part}`, type: 'number', label: `${humanize(name)} (${part})` })),
  { name: 'top_posts', type: 'any', label: 'Top Posts' },
  { name: 'raw', type: 'any', label: 'All Analytics' },
] satisfies InterfaceField[];

const analyticsSample: JsonObject = {
  start: '2026-11-27',
  end: '2026-12-03',
  ...Object.fromEntries(summaryKeys.map(({ name, part }) => [`${name}_${part}`, 0])),
  top_posts: {},
  raw: {},
};

const rangeField: Parameter = {
  name: 'range',
  type: 'select',
  label: 'Period',
  required: true,
  default: '7d',
  options: [
    { label: 'Last 7 days', value: '7d' },
    { label: 'Last 30 days', value: '30d' },
    { label: 'Month to date', value: 'mtd' },
    {
      label: 'Custom',
      value: 'custom',
      nested: [
        { name: 'start', type: 'date', label: 'Start Date', required: true },
        { name: 'end', type: 'date', label: 'End Date', required: true },
      ],
    },
  ],
};

export const reportActions: ModuleDefinition[] = [
  {
    name: 'get_post_metrics',
    typeId: ModuleType.Action,
    label: 'Get Post Metrics',
    description: 'Gets the latest metrics of a published post (impressions, reactions, comments…).',
    crud: 'read',
    api: { url: '/posts/{{parameters.post_id}}/metrics', method: 'GET', response: { output: metricsOutput } },
    parameters: [],
    expect: [postIdField],
    interface: metricsInterface,
    samples: metricsSample,
  },
  {
    name: 'get_workspace_analytics',
    typeId: ModuleType.Action,
    label: 'Get Workspace Analytics',
    description: 'Gets the analytics of the workspace for a period, compared with the period before.',
    crud: 'read',
    api: {
      url: '/analytics',
      method: 'GET',
      qs: {
        range: '{{parameters.range}}',
        start: '{{if(parameters.start; formatDate(parameters.start; "YYYY-MM-DD"); undefined)}}',
        end: '{{if(parameters.end; formatDate(parameters.end; "YYYY-MM-DD"); undefined)}}',
        'channels[]': '{{ifempty(parameters.channels; undefined)}}',
        'labels[]': '{{ifempty(parameters.labels; undefined)}}',
      },
      response: {
        valid: `{{length(replace(join(ifempty(parameters.channels; emptyarray); ","); "${UUID_LIST}"; "")) = 0}}`,
        error: { ...errorResponse, '200': { type: 'DataError', message: 'A channel in Channels is not a TryPost channel ID. Pick channels from the list.' } },
        output: analyticsOutput,
      },
    },
    parameters: [],
    expect: [
      rangeField,
      { name: 'channels', type: 'select', label: 'Channels', multiple: true, mode: 'edit', options: 'rpc://list_channels', help: 'Leave empty for every channel.' },
      { name: 'labels', type: 'select', label: 'Labels', multiple: true, options: 'rpc://list_labels', help: 'Only posts with these labels.' },
    ] satisfies Parameter[],
    interface: analyticsInterface,
    samples: analyticsSample,
  },
];
