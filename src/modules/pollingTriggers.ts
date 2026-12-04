import {
  accountInterface,
  accountOutput,
  ideaInterface,
  ideaOutput,
  postAwaitingApprovalInterface,
  postAwaitingApprovalOutput,
} from '@/outputs.js';
import { sampleAccount, sampleIdea, samplePostAwaitingApproval } from '@/samples.js';
import type { JsonObject } from '@/types/api.js';
import { ModuleType } from '@/types/make.js';
import type { ModuleDefinition, Parameter } from '@/types/make.js';

const EPOCH_LIMIT = 300;

const limitParameter = [
  {
    name: 'limit',
    type: 'uinteger',
    label: 'Limit',
    required: true,
    default: 10,
    help: 'The most records Make returns in one run.',
  },
] satisfies Parameter[];

const restDate = (path: string): string => `{{parseDate(${path}; "YYYY-MM-DD HH:mm:ss"; "UTC")}}`;

const pagedPoll = (url: string, qs: JsonObject, response: JsonObject): JsonObject => ({
  url,
  method: 'GET',
  qs: { ...qs, page: 1 },
  pagination: { qs: { page: '{{pagination.page}}' }, condition: '{{body.meta.current_page < body.meta.last_page}}' },
  response: { iterate: '{{body.data}}', limit: '{{parameters.limit}}', ...response },
});

const epoch = (label: string, date: string): JsonObject => ({ response: { limit: EPOCH_LIMIT, output: { label, date } } });

const watchNewIdeas: ModuleDefinition = {
  name: 'watch_new_ideas',
  typeId: ModuleType.Trigger,
  label: 'Watch New Ideas',
  description: 'Triggers when an idea is added.',
  api: pagedPoll('/ideas', {}, {
    output: ideaOutput('item'),
    trigger: { id: '{{item.id}}', date: restDate('item.created_at'), type: 'date', order: 'desc' },
  }),
  parameters: limitParameter,
  expect: [],
  interface: ideaInterface,
  samples: sampleIdea,
  epoch: epoch('{{ifempty(item.title; item.id)}}', restDate('item.created_at')),
};

const watchPostsAwaitingApproval: ModuleDefinition = {
  name: 'watch_posts_awaiting_approval',
  typeId: ModuleType.Trigger,
  label: 'Watch Posts Awaiting Approval',
  description: 'Triggers when a post is sent for approval, including again after a rejection.',
  api: pagedPoll('/posts', { status: 'pending_approval' }, {
    output: postAwaitingApprovalOutput('item'),
    trigger: {
      id: '{{item.id}}{{item.approval_requested_at}}',
      date: restDate('ifempty(item.approval_requested_at; item.updated_at)'),
      type: 'date',
      order: 'unordered',
    },
  }),
  parameters: limitParameter,
  expect: [],
  interface: postAwaitingApprovalInterface,
  samples: samplePostAwaitingApproval,
  epoch: epoch('{{substring(stripHTML(ifempty(item.content; "")); 0; 60)}}', restDate('item.approval_requested_at')),
};

const watchNewSocialAccounts: ModuleDefinition = {
  name: 'watch_new_social_accounts',
  typeId: ModuleType.Trigger,
  label: 'Watch New Social Accounts',
  description: 'Triggers when a social account is connected.',
  api: pagedPoll('/social-accounts', {}, {
    output: accountOutput('item'),
    trigger: { id: '{{item.id}}', type: 'id', order: 'unordered' },
  }),
  parameters: limitParameter,
  expect: [],
  interface: accountInterface,
  samples: sampleAccount,
};

export const pollingTriggers: ModuleDefinition[] = [watchNewIdeas, watchPostsAwaitingApproval, watchNewSocialAccounts];
