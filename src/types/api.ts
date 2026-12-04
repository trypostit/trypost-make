export type JsonValue = string | number | boolean | null | JsonValue[] | { [key: string]: JsonValue };

export type JsonObject = { [key: string]: JsonValue };

export type PaginationLinks = { first: string | null; last: string | null; prev: string | null; next: string | null };

export type PaginationMeta = { current_page: number; last_page: number; per_page: number; total: number };

export type Paginated<T> = { data: T[]; links: PaginationLinks; meta: PaginationMeta };

export type ErrorBody = { message?: string; errors?: Record<string, string[]> };

export type Person = { id: string; name: string };
