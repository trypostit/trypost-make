export type WebhookEvent =
  | 'post.created'
  | 'post.scheduled'
  | 'post.unscheduled'
  | 'post.published'
  | 'post.failed'
  | 'post.deleted'
  | 'post.deleted_on_network';

export type ApiWebhook = { id: string; endpoint: string; events: WebhookEvent[]; status: string; signing_secret: string };

export type WebhookDelivery<T> = { id: string; type: WebhookEvent | 'webhook.test'; data: T; created_at: string };
