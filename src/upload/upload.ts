import type { JSONValue } from '@makehq/sdk';

import { sectionText } from '@/render.js';
import type { AppDefinition, ModuleDefinition } from '@/types/make.js';
import type { AppAssets, ManagementClient, UploadReport, UploadStep, UploadTarget } from '@/upload/client.js';

const CONNECTION_TYPE = 'basic';

const WEBHOOK_TYPE = 'web';

const TESTING_SUFFIX = '-testing';

class UploadStopped extends Error {}

const normalized = (section: unknown): string => {
  if (typeof section === 'string') {
    return JSON.stringify(JSON.parse(section));
  }

  return JSON.stringify(section);
};

export const describeRemoteError = (error: unknown): string => {
  if (error instanceof UploadStopped) {
    return error.message;
  }

  const statusCode = (error as { statusCode?: unknown } | null)?.statusCode;

  if (typeof statusCode === 'number') {
    return `Make answered HTTP ${statusCode}`;
  }

  return 'the request to Make failed';
};

const refusal = (app: { public: boolean }, target: UploadTarget): string | null => {
  if (target.appName.endsWith(TESTING_SUFFIX)) {
    if (app.public) {
      return `${target.appName} is public; a testing app must stay private`;
    }

    return null;
  }

  if (target.confirmPublicApp !== true) {
    return `${target.appName} is not a testing app; pass --confirm-public-app to write it`;
  }

  return null;
};

const moduleBody = (module: ModuleDefinition, connection: string, webhooks: Map<string, string>): Record<string, JSONValue> => {
  const body: Record<string, JSONValue> = {
    name: module.name,
    typeId: module.typeId,
    label: module.label,
    description: module.description,
    moduleInitMode: 'blank',
    connection,
  };

  if (module.webhook !== undefined) {
    body.webhook = webhooks.get(module.webhook) ?? module.webhook;
  }

  if (module.crud !== undefined) {
    body.crud = module.crud;
  }

  return body;
};

const moduleSections = (module: ModuleDefinition): [string, unknown][] => {
  const sections: [string, unknown][] = [
    ['api', module.api],
    ['parameters', module.parameters],
    ['expect', module.expect],
    ['interface', module.interface],
    ['samples', module.samples],
  ];

  if (module.epoch !== undefined) {
    sections.push(['epoch', module.epoch]);
  }

  return sections;
};

export const uploadApp = async (
  client: ManagementClient,
  target: UploadTarget,
  definition: AppDefinition,
  assets?: AppAssets,
): Promise<UploadReport> => {
  const steps: UploadStep[] = [];
  const { appName, appVersion } = target;

  const step = async <T>(name: string, run: () => Promise<T>): Promise<T> => {
    try {
      const result = await run();
      steps.push({ name, status: 'ok' });

      return result;
    } catch (error) {
      steps.push({ name, status: 'failed', detail: describeRemoteError(error) });
      throw new UploadStopped(name);
    }
  };

  const writeSection = async (name: string, section: unknown, write: (body: string) => Promise<void>, readBack: () => Promise<unknown>): Promise<void> => {
    const body = sectionText(section);
    await step(name, () => write(body));
    await step(`${name}.readback`, async () => {
      if (normalized(await readBack()) !== normalized(body)) {
        throw new UploadStopped('the section Make returned differs from the one sent');
      }
    });
  };

  try {
    const app = await step('app', () => client.apps.get(appName, appVersion, { cols: ['public'] }));
    const refused = refusal(app, target);

    if (refused !== null) {
      steps.push({ name: 'app.guard', status: 'failed', detail: refused });

      return { ok: false, steps };
    }

    await writeSection(
      'base',
      definition.base,
      (body) => client.apps.setSection(appName, appVersion, 'base', body),
      () => client.apps.getSection(appName, appVersion, 'base'),
    );

    if (assets !== undefined) {
      await step('icon', () => client.apps.setIcon(appName, appVersion, assets.icon));
      await step('docs', () => client.apps.setDocs(appName, appVersion, assets.docs));
      await step('docs.readback', async () => {
        if ((await client.apps.getDocs(appName, appVersion)).trim() !== assets.docs.trim()) {
          throw new UploadStopped('the docs Make returned differ from the ones sent');
        }
      });
    }

    const connectionName = await step('connection', async () => {
      const found = (await client.connections.list(appName)).find((item) => item.label === definition.connection.label);

      if (found !== undefined) {
        return found.name;
      }

      return (await client.connections.create(appName, { type: CONNECTION_TYPE, label: definition.connection.label })).name;
    });

    for (const section of ['api', 'parameters'] as const) {
      await writeSection(
        `connection.${section}`,
        definition.connection[section],
        (body) => client.connections.setSection(connectionName, section, body),
        () => client.connections.getSection(connectionName, section),
      );
    }

    const webhookNames = new Map<string, string>();

    for (const webhook of definition.webhooks) {
      const webhookName = await step(`webhook ${webhook.name}`, async () => {
        const findByLabel = async (): Promise<string | undefined> =>
          (await client.webhooks.list(appName)).find((item) => item.label === webhook.label)?.name;
        const found = await findByLabel();

        if (found !== undefined) {
          return found;
        }

        await client.webhooks.create(appName, { type: WEBHOOK_TYPE, label: webhook.label });
        const created = await findByLabel();

        if (created === undefined) {
          throw new UploadStopped(`Make did not list the new webhook ${webhook.label}`);
        }

        return created;
      });
      webhookNames.set(webhook.name, webhookName);

      for (const section of ['api', 'parameters', 'attach', 'detach'] as const) {
        await writeSection(
          `webhook ${webhook.name}.${section}`,
          webhook[section],
          (body) => client.webhooks.setSection(webhookName, section, body),
          () => client.webhooks.getSection(webhookName, section),
        );
      }

      steps.push({ name: `webhook ${webhook.name}.connection`, status: 'skipped', detail: 'bind it to the TryPost connection in the Make editor' });
    }

    for (const rpc of definition.rpcs) {
      await step(`rpc ${rpc.name}`, async () => {
        const exists = (await client.rpcs.list(appName, appVersion)).some((item) => item.name === rpc.name);

        if (!exists) {
          await client.rpcs.create(appName, appVersion, { name: rpc.name, label: rpc.label });
        }

        await client.rpcs.update(appName, appVersion, rpc.name, { label: rpc.label, connection: connectionName });
      });

      for (const section of ['api', 'parameters'] as const) {
        await writeSection(
          `rpc ${rpc.name}.${section}`,
          rpc[section],
          (body) => client.rpcs.setSection(appName, appVersion, rpc.name, section, body),
          () => client.rpcs.getSection(appName, appVersion, rpc.name, section),
        );
      }
    }

    for (const module of definition.modules) {
      await step(`module ${module.name}`, async () => {
        const exists = (await client.modules.list(appName, appVersion)).some((item) => item.name === module.name);

        if (exists) {
          await client.modules.update(appName, appVersion, module.name, { label: module.label, description: module.description, connection: connectionName });

          return;
        }

        await client.fetch(`/sdk/apps/${appName}/${appVersion}/modules`, {
          method: 'POST',
          body: moduleBody(module, connectionName, webhookNames),
        });
      });

      for (const [section, value] of moduleSections(module)) {
        await writeSection(
          `module ${module.name}.${section}`,
          value,
          (body) => client.modules.setSection(appName, appVersion, module.name, section as never, body),
          () => client.modules.getSection(appName, appVersion, module.name, section as never),
        );
      }
    }
  } catch (error) {
    if (error instanceof UploadStopped) {
      return { ok: false, steps };
    }

    throw error;
  }

  return { ok: true, steps };
};
