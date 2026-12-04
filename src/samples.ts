import type { Idea } from '@/types/idea.js';
import type { Label, LabelRef } from '@/types/label.js';
import type { Note } from '@/types/note.js';
import type { Post, PostAwaitingApproval } from '@/types/post.js';
import type { SocialAccount } from '@/types/socialAccount.js';

const AUTHOR = 'Jane Cooper';

export const sampleLabel: Label = { id: '9d0e1f2a-3b4c-4d5e-8f6a-7b8c9d0e1f2a', name: 'Launch', color: '#6366F1' };

const labelRef: LabelRef = { id: sampleLabel.id, name: sampleLabel.name };

export const sampleAccount: SocialAccount = {
  id: '9c1d2e3f-4a5b-4c6d-8e7f-0a1b2c3d4e5f',
  network: 'linkedin',
  name: 'Acme Inc',
  username: 'acme',
  status: 'connected',
  has_posting_schedule: true,
  timezone: 'America/New_York',
};

export const samplePost: Post = {
  id: '9d3c1f2a-6b4e-4c8a-9f1e-2a7b5c8d0e41',
  status: 'published',
  publish_status: 'published',
  content: '<p>We just shipped our new scheduler.</p>',
  content_text: 'We just shipped our new scheduler.',
  content_type: 'linkedin_post',
  channel_id: sampleAccount.id,
  network: 'linkedin',
  channel_name: 'Acme Inc',
  channel_username: 'acme',
  scheduled_at: '2026-12-10T15:00:00.000Z',
  published_at: '2026-12-10T15:00:04.000Z',
  permalink: 'https://www.linkedin.com/feed/update/urn:li:share:7000000000000000000',
  error_message: null,
  labels: [labelRef],
  label_names: 'Launch',
  author_name: AUTHOR,
  created_at: '2026-12-03T10:00:00.000Z',
  updated_at: '2026-12-10T15:00:04.000Z',
};

export const samplePostAwaitingApproval: PostAwaitingApproval = {
  ...samplePost,
  status: 'pending_approval',
  publish_status: 'pending',
  published_at: null,
  permalink: null,
  approval_requested_at: '2026-12-04T09:00:00.000Z',
};

export const sampleIdea: Idea = {
  id: '9e2f3a4b-5c6d-4e7f-8a9b-0c1d2e3f4a5b',
  title: 'Holiday campaign',
  body: '<p>Three posts for the week before the holidays.</p>',
  idea_stage_id: '9f3a4b5c-6d7e-4f8a-9b0c-1d2e3f4a5b6c',
  labels: [labelRef],
  label_names: 'Launch',
  created_at: '2026-12-03T10:00:00.000Z',
  updated_at: '2026-12-03T10:00:00.000Z',
};

export const sampleNote: Note = {
  id: '9a1b2c3d-4e5f-4a6b-8c7d-8e9f0a1b2c3d',
  post_id: samplePost.id,
  body: 'Looks good to me.',
  author_name: AUTHOR,
  created_at: '2026-12-03T10:00:00.000Z',
};
