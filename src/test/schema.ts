import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';

import { Ajv, type ValidateFunction } from 'ajv';

export type SectionKind = 'base' | 'api' | 'parameters' | 'samples' | 'epoch' | 'unchecked';

const SCHEMA_DIRECTORY = join(import.meta.dirname, 'schemas');

const SCHEMA_FILES: Record<Exclude<SectionKind, 'unchecked'>, string> = {
  base: 'base.json',
  api: 'api.json',
  parameters: 'parameters.json',
  samples: 'samples.json',
  epoch: 'epoch.json',
};

const ajv = new Ajv({ strict: false, unicodeRegExp: false, allErrors: true });

for (const file of readdirSync(SCHEMA_DIRECTORY).filter((name) => name.endsWith('.json'))) {
  ajv.addSchema(JSON.parse(readFileSync(join(SCHEMA_DIRECTORY, file), 'utf8')), file);
}

const validatorFor = (kind: Exclude<SectionKind, 'unchecked'>): ValidateFunction => {
  const validator = ajv.getSchema(SCHEMA_FILES[kind]);

  if (validator === undefined) {
    throw new Error(`Missing Make editor schema ${SCHEMA_FILES[kind]}`);
  }

  return validator;
};

export const validateSection = (kind: SectionKind, json: unknown): string[] => {
  if (kind === 'unchecked') {
    return [];
  }

  const validate = validatorFor(kind);

  if (validate(json)) {
    return [];
  }

  return (validate.errors ?? []).map((error) => `${error.instancePath || '/'} ${error.message ?? 'is invalid'}`);
};

const SECTION_KINDS: Record<string, SectionKind> = {
  api: 'api',
  attach: 'api',
  detach: 'api',
  parameters: 'parameters',
  expect: 'parameters',
  interface: 'parameters',
  samples: 'samples',
  epoch: 'epoch',
};

export const kindOf = (path: string): SectionKind => {
  if (path === 'base.json') {
    return 'base';
  }

  if (path.startsWith('webhooks/') && path.endsWith('/api.json')) {
    return 'unchecked';
  }

  const section = path.split('/').at(-1)?.replace('.json', '') ?? '';

  return SECTION_KINDS[section] ?? 'unchecked';
};
