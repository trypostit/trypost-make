import type { JsonObject } from '@/types/api.js';
import type { ApiLabel, LabelRef } from '@/types/label.js';

export type ApiIdea = {
  id: string;
  idea_stage_id: string | null;
  title: string | null;
  body: string | null;
  position: number;
  media: JsonObject[];
  labels?: ApiLabel[];
  created_at: string;
  updated_at: string;
};

export type ApiIdeaStage = { id: string; name: string };

export type Idea = {
  id: string;
  title: string | null;
  body: string | null;
  idea_stage_id: string | null;
  labels: LabelRef[];
  label_names: string;
  created_at: string | null;
  updated_at: string | null;
};
