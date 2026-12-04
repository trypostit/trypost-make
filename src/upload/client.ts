import type { FetchOptions, SDKApps, SDKConnections, SDKModules, SDKRPCs, SDKWebhooks } from '@makehq/sdk';

export type ManagementClient = {
  apps: Pick<SDKApps, 'get' | 'setSection' | 'getSection' | 'setIcon' | 'setDocs' | 'getDocs'>;
  connections: Pick<SDKConnections, 'list' | 'create' | 'setSection' | 'getSection'>;
  webhooks: Pick<SDKWebhooks, 'list' | 'create' | 'setSection' | 'getSection'>;
  rpcs: Pick<SDKRPCs, 'list' | 'create' | 'update' | 'setSection' | 'getSection'>;
  modules: Pick<SDKModules, 'list' | 'update' | 'setSection' | 'getSection'>;
  fetch: <T = unknown>(url: string, options?: FetchOptions) => Promise<T>;
};

export type UploadTarget = { appName: string; appVersion: number; confirmPublicApp?: boolean };

export type UploadStepStatus = 'ok' | 'failed' | 'skipped';

export type UploadStep = { name: string; status: UploadStepStatus; detail?: string };

export type UploadReport = { ok: boolean; steps: UploadStep[] };

export type AppAssets = { icon: Uint8Array; docs: string };
