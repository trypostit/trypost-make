import type { FetchOptions, JSONValue, SDKApp, SDKConnection, SDKModule, SDKRPC, SDKWebhook } from '@makehq/sdk';

import type { ManagementClient } from '@/upload/client.js';
import type { AppDefinition } from '@/types/make.js';

export type ComponentKind = 'app' | 'connection' | 'webhook' | 'rpc' | 'module';

export type FakeApp = Pick<SDKApp, 'name' | 'version' | 'public'>;

export type ExistingComponents = { connections: string[]; webhooks: string[]; rpcs: string[]; modules: string[] };

export type FakeOptions = {
  app: FakeApp;
  connectionName?: string;
  webhookNames?: Record<string, string>;
  corruptReadback?: string;
  existing?: ExistingComponents;
};

export type FetchCall = { method: string; url: string; body: JSONValue | undefined };

export type FakeClient = ManagementClient & {
  kinds: () => ComponentKind[];
  writes: () => Map<string, string>;
  readbacks: () => Map<string, string>;
  count: (method: string) => number;
  fetched: (method: string, url: string) => FetchCall[];
};

export const everyComponentOf = (definition: AppDefinition): ExistingComponents => ({
  connections: [definition.connection.label],
  webhooks: definition.webhooks.map((webhook) => webhook.label),
  rpcs: definition.rpcs.map((rpc) => rpc.name),
  modules: definition.modules.map((module) => module.name),
});

const asJson = (value: unknown): JSONValue => value as JSONValue;

export const fakeClient = (options: FakeOptions): FakeClient => {
  const calls: string[] = [];
  const kinds: ComponentKind[] = [];
  const writes = new Map<string, string>();
  const readbacks = new Map<string, string>();
  const fetches: FetchCall[] = [];
  const existing = options.existing ?? { connections: [], webhooks: [], rpcs: [], modules: [] };
  const connections: SDKConnection[] = existing.connections.map((label) => ({ name: options.connectionName ?? 'trypost', label, type: 'basic' }));
  const webhooks: SDKWebhook[] = existing.webhooks.map((label) => ({ name: options.webhookNames?.[label] ?? label, label, type: 'web' }));
  const rpcs: SDKRPC[] = existing.rpcs.map((name) => ({ name, label: name, connection: null, altConnection: null }));
  const modules: Pick<SDKModule, 'name'>[] = existing.modules.map((name) => ({ name }));

  const components = new Set<string>();

  const record = (method: string): void => {
    calls.push(method);
  };

  const kindOf = (key: string): ComponentKind => {
    const prefix = key.split(':')[0];

    if (prefix === 'connection' || prefix === 'webhook' || prefix === 'rpc' || prefix === 'module') {
      return prefix;
    }

    return 'app';
  };

  const write = (key: string, body: string): void => {
    calls.push('setSection');
    writes.set(key, body);
    const component = key.split('/')[0] ?? key;

    if (!components.has(component)) {
      components.add(component);
      kinds.push(kindOf(key));
    }
  };

  const read = (key: string): string => {
    calls.push('getSection');
    const stored = writes.get(key) ?? '';
    const returned = options.corruptReadback === key ? '{"corrupted":true}' : stored;
    readbacks.set(key, returned);

    return returned;
  };

  return {
    apps: {
      get: async () => {
        record('get');

        return asJson(options.app) as never;
      },
      setSection: async (_name, _version, section, body) => write(section, body),
      getSection: async (_name, _version, section) => read(section),
      setIcon: async () => {
        record('setIcon');

        return true;
      },
      setDocs: async (_name, _version, docs) => {
        record('setDocs');
        writes.set('docs', docs);

        return true;
      },
      getDocs: async () => {
        record('getDocs');
        const stored = writes.get('docs') ?? '';

        return options.corruptReadback === 'docs' ? 'corrupted' : stored;
      },
    },
    connections: {
      list: async () => {
        record('list');

        return connections;
      },
      create: async (_appName, body) => {
        record('create');
        const created: SDKConnection = { name: options.connectionName ?? 'trypost', label: body.label, type: body.type };
        connections.push(created);

        return created;
      },
      setSection: async (name, section, body) => write(`connection:${name}/${section}`, body),
      getSection: async (name, section) => read(`connection:${name}/${section}`),
    },
    webhooks: {
      list: async () => {
        record('list');

        return webhooks;
      },
      create: async (_appName, body) => {
        record('create');
        webhooks.push({ name: options.webhookNames?.[body.label] ?? body.label, label: body.label, type: body.type });

        return { label: body.label, type: body.type };
      },
      setSection: async (name, section, body) => write(`webhook:${name}/${section}`, body),
      getSection: async (name, section) => read(`webhook:${name}/${section}`),
    },
    rpcs: {
      list: async () => {
        record('list');

        return rpcs;
      },
      create: async (_appName, _appVersion, body) => {
        record('create');
        rpcs.push({ name: body.name, label: body.label, connection: null, altConnection: null });

        return { name: body.name, label: body.label } as never;
      },
      update: async (_appName, _appVersion, name) => {
        record('update');

        return { name, label: name, connection: null, altConnection: null };
      },
      setSection: async (_appName, _appVersion, name, section, body) => write(`rpc:${name}/${section}`, body),
      getSection: async (_appName, _appVersion, name, section) => read(`rpc:${name}/${section}`),
    },
    modules: {
      list: async () => {
        record('list');

        return modules as SDKModule[];
      },
      update: async (_appName, _appVersion, name) => {
        record('update');

        return { name } as SDKModule;
      },
      setSection: async (_appName, _appVersion, name, section, body) => write(`module:${name}/${section}`, body),
      getSection: async (_appName, _appVersion, name, section) => read(`module:${name}/${section}`),
    },
    fetch: async <T>(url: string, fetchOptions?: FetchOptions): Promise<T> => {
      const method = fetchOptions?.method ?? 'GET';
      record(method === 'POST' ? 'create' : 'fetch');
      fetches.push({ method, url, body: fetchOptions?.body as JSONValue | undefined });

      return {} as T;
    },
    kinds: () => kinds,
    writes: () => writes,
    readbacks: () => readbacks,
    count: (method) => calls.filter((call) => call === method).length,
    fetched: (method, url) => fetches.filter((call) => call.method === method && call.url === url),
  };
};
