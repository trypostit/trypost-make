export type Platform =
  | 'linkedin'
  | 'linkedin-page'
  | 'x'
  | 'tiktok'
  | 'youtube'
  | 'facebook'
  | 'instagram'
  | 'instagram-facebook'
  | 'threads'
  | 'pinterest'
  | 'bluesky'
  | 'mastodon'
  | 'telegram'
  | 'discord'
  | 'google_business';

export type ApiSocialAccount = {
  id: string;
  platform: Platform | null;
  display_name: string | null;
  username: string | null;
  status: string | null;
  has_posting_schedule?: boolean;
  timezone?: string;
};

export type SocialAccount = {
  id: string;
  network: Platform | null;
  name: string | null;
  username: string | null;
  status: string | null;
  has_posting_schedule: boolean | null;
  timezone: string | null;
};
