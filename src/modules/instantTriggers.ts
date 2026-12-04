import { postInterface, postOutput } from '@/outputs.js';
import { samplePost } from '@/samples.js';
import { ModuleType } from '@/types/make.js';
import type { InterfaceField, ModuleDefinition } from '@/types/make.js';
import type { WebhookEvent } from '@/types/webhook.js';
import { webhookName } from '@/webhooks.js';

type InstantTrigger = { event: WebhookEvent; name: string; label: string; description: string };

const POST_TRIGGERS: InstantTrigger[] = [
  { event: 'post.created', name: 'watch_new_posts', label: 'Watch New Posts', description: 'Triggers when a post is created, including a post created already scheduled.' },
  {
    event: 'post.scheduled',
    name: 'watch_scheduled_posts',
    label: 'Watch Scheduled Posts',
    description: 'Triggers when a post moves to scheduled, such as a draft being scheduled or a post being approved.',
  },
  {
    event: 'post.unscheduled',
    name: 'watch_unscheduled_posts',
    label: 'Watch Unscheduled Posts',
    description: 'Triggers when a scheduled post goes back to draft or is sent for approval.',
  },
  { event: 'post.published', name: 'watch_published_posts', label: 'Watch Published Posts', description: 'Triggers when a post is published on its network.' },
  { event: 'post.failed', name: 'watch_failed_posts', label: 'Watch Failed Posts', description: 'Triggers when a post fails to publish.' },
];

const deletedInterface = [
  { name: 'id', type: 'text', label: 'Post ID' },
  { name: 'workspace_id', type: 'text', label: 'Workspace ID' },
] satisfies InterfaceField[];

const postTrigger = (trigger: InstantTrigger): ModuleDefinition => ({
  name: trigger.name,
  typeId: ModuleType.InstantTrigger,
  label: trigger.label,
  description: trigger.description,
  webhook: webhookName(trigger.event),
  api: { output: postOutput('webhook', 'body.data') },
  parameters: [],
  expect: [],
  interface: postInterface,
  samples: samplePost,
});

const watchDeletedPosts: ModuleDefinition = {
  name: 'watch_deleted_posts',
  typeId: ModuleType.InstantTrigger,
  label: 'Watch Deleted Posts',
  description: 'Triggers when a post is deleted in TryPost. Only its ID is sent.',
  webhook: webhookName('post.deleted'),
  api: { output: { id: '{{body.data.id}}', workspace_id: '{{body.data.workspace_id}}' } },
  parameters: [],
  expect: [],
  interface: deletedInterface,
  samples: { id: samplePost.id, workspace_id: '9a0b1c2d-3e4f-4a5b-8c6d-7e8f9a0b1c2d' },
};

const watchPostsDeletedOnNetwork = postTrigger({
  event: 'post.deleted_on_network',
  name: 'watch_posts_deleted_on_network',
  label: 'Watch Posts Deleted on Network',
  description: 'Triggers when a published post is deleted on its network.',
});

export const instantTriggers: ModuleDefinition[] = [...POST_TRIGGERS.map(postTrigger), watchDeletedPosts, watchPostsDeletedOnNetwork];
