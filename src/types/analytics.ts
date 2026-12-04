import type { JsonObject } from '@/types/api.js';
import type { PublishStatus } from '@/types/post.js';
import type { Platform } from '@/types/socialAccount.js';

export const SNAPSHOT_COUNTS = [
  'reactions_count',
  'comments_count',
  'shares_count',
  'saves_count',
  'views_count',
  'impressions_count',
  'reach_count',
  'engagement_count',
  'exposure_count',
] as const;

export type ApiMetric = { value: number | null };

export type SnapshotCount = (typeof SNAPSHOT_COUNTS)[number];

export type MetricsSnapshot = Partial<Record<SnapshotCount, number | null>>;

export type AvailableMetrics = {
  available: true;
  reason: null;
  snapshot: MetricsSnapshot | null;
  metrics: Record<string, ApiMetric> | ApiMetric[];
};

export type UnavailableMetrics = { unsupported: true; reason: string | null };

export type ApiPublicationAnalytics = AvailableMetrics | UnavailableMetrics;

export type ApiPostMetrics = {
  post_id: string;
  platform: Platform | null;
  publish_status: PublishStatus;
  platform_url: string | null;
  metrics: ApiPublicationAnalytics;
};

export type MetricComparison = { value: number | null; previous: number | null; change: number | null };

export type DateRange = { start: string; end: string };

export type ApiWorkspaceAnalytics = {
  range: DateRange;
  summary: Record<string, MetricComparison>;
  top_posts: JsonObject;
};

export type AnalyticsRange = '7d' | '30d' | 'mtd' | 'custom';
