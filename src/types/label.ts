export type ApiLabel = { id: string; name: string; color: string | null; created_at?: string; updated_at?: string };

export type Label = { id: string; name: string; color: string | null };

export type LabelRef = Pick<Label, 'id' | 'name'>;
