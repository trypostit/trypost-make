import { mkdir, rm, writeFile } from 'node:fs/promises';
import { dirname, join } from 'node:path';

import type { AppDefinition } from '@/types/make.js';

export type RenderedApp = Map<string, string>;

const pretty = (section: unknown): string => `${JSON.stringify(section, null, 2)}\n`;

export const render = (app: AppDefinition): RenderedApp => {
  const files: RenderedApp = new Map();

  files.set('base.json', pretty(app.base));
  files.set('connection/api.json', pretty(app.connection.api));
  files.set('connection/parameters.json', pretty(app.connection.parameters));

  for (const webhook of app.webhooks) {
    for (const section of ['api', 'parameters', 'attach', 'detach'] as const) {
      files.set(`webhooks/${webhook.name}/${section}.json`, pretty(webhook[section]));
    }
  }

  for (const rpc of app.rpcs) {
    files.set(`rpcs/${rpc.name}/api.json`, pretty(rpc.api));
    files.set(`rpcs/${rpc.name}/parameters.json`, pretty(rpc.parameters));
  }

  for (const module of app.modules) {
    for (const section of ['api', 'parameters', 'expect', 'interface', 'samples'] as const) {
      files.set(`modules/${module.name}/${section}.json`, pretty(module[section]));
    }

    if (module.epoch !== undefined) {
      files.set(`modules/${module.name}/epoch.json`, pretty(module.epoch));
    }
  }

  return files;
};

export const writeRendered = async (files: RenderedApp, directory: string): Promise<void> => {
  await rm(directory, { recursive: true, force: true });

  for (const [path, contents] of files) {
    const target = join(directory, path);
    await mkdir(dirname(target), { recursive: true });
    await writeFile(target, contents);
  }
};
