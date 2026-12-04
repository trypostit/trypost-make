import type { JsonObject, Person } from '@/types/api.js';
import type { ApiLabel, LabelRef } from '@/types/label.js';
import type { ApiSocialAccount, Platform } from '@/types/socialAccount.js';

export type PostStatus = 'draft' | 'pending_approval' | 'scheduled' | 'publishing' | 'published' | 'failed';

export type PublishStatus = 'pending' | 'publishing' | 'retrying' | 'pending_review' | 'published' | 'failed' | 'rejected' | 'deleted';

export type ApiPost = {
  id: string;
  workspace_id?: string;
  workspace?: { id: string; name: string | null };
  user_id?: string;
  post_group_id?: string | null;
  created_via?: string | null;
  origin?: 'trypost' | 'network';
  schedule_mode?: 'queue' | 'custom' | null;
  recurrence?: JsonObject | null;
  media: JsonObject[] | null;
  meta: JsonObject | unknown[] | null;
  platform_post_id?: string | null;
  display_avatar: string | null;
  approval_requested_by?: Person | null;
  approved_by?: Person | null;
  approved_at?: string | null;
  status: PostStatus;
  publish_status: PublishStatus;
  content: string | null;
  content_type: string | null;
  platform: Platform | null;
  social_account_id?: string | null;
  social_account?: ApiSocialAccount | null;
  display_name: string | null;
  display_username: string | null;
  scheduled_at: string | null;
  published_at: string | null;
  approval_requested_at?: string | null;
  platform_url: string | null;
  error_message: string | null;
  labels?: ApiLabel[];
  author: Person | null;
  created_at: string;
  updated_at: string;
};

export type Post = {
  id: string;
  status: PostStatus;
  publish_status: PublishStatus;
  content: string;
  content_text: string;
  content_type: string | null;
  channel_id: string | null;
  network: Platform | null;
  channel_name: string | null;
  channel_username: string | null;
  scheduled_at: string | null;
  published_at: string | null;
  permalink: string | null;
  error_message: string | null;
  labels: LabelRef[];
  label_names: string;
  author_name: string | null;
  created_at: string | null;
  updated_at: string | null;
};

export type PostAwaitingApproval = Post & { approval_requested_at: string | null };

export type PostDeletedEvent = { id: string; workspace_id: string };

export type PostBatchResponse = { posts: ApiPost[] };

export type PostBatch = { posts: Post[]; post_ids: string };

export type ApprovePostRequestBody = { publish_now?: true; scheduled_at?: string };

export type AttachMediaRequestBody = { urls: { url: string }[] };

export type MediaFailure = { url: string; reason: string; message: string };

export type MediaAttachResult = { attached_count: number; failed_urls: string[]; failures: MediaFailure[] };

export type AttachMediaResponse = { post: ApiPost } & MediaAttachResult;

export type AttachedMedia = Post & MediaAttachResult;

export type PostListParams = { search?: string; status?: PostStatus; 'channels[]'?: string };
