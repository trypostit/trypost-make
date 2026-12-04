import { expect, test } from 'vitest';

import { app } from '@/app.js';
import { render } from '@/render.js';
import { kindOf, validateSection } from '@/test/schema.js';
import { ModuleType, type ModuleDefinition } from '@/types/make.js';

const fakeModule: ModuleDefinition = {
  name: 'fake_module',
  typeId: ModuleType.Action,
  label: 'Fake Module',
  description: 'Does nothing.',
  api: { url: '/workspace', method: 'GET', response: { output: '{{body}}' } },
  parameters: [],
  expect: [{ name: 'text', type: 'text', label: 'Text' }],
  interface: [{ name: 'id', type: 'text', label: 'ID' }],
  samples: { id: 'sample' },
};

test('render writes one JSON file per section, pretty printed', () => {
  const files = render({ ...app, modules: [fakeModule] });

  expect([...files.keys()]).toEqual(
    expect.arrayContaining([
      'base.json',
      'connection/api.json',
      'connection/parameters.json',
      'modules/fake_module/api.json',
      'modules/fake_module/parameters.json',
      'modules/fake_module/expect.json',
      'modules/fake_module/interface.json',
      'modules/fake_module/samples.json',
    ]),
  );
  expect(files.get('modules/fake_module/samples.json')).toBe(`${JSON.stringify(fakeModule.samples, null, 2)}\n`);
});

test('a module without epoch renders no epoch file', () => {
  expect(render({ ...app, modules: [fakeModule] }).has('modules/fake_module/epoch.json')).toBe(false);
});

test('a section that breaks the Make editor schema is reported', () => {
  expect(validateSection('parameters', [{ name: 'text', type: 'not-a-type', label: 'Text' }])).not.toEqual([]);
});

test('every rendered section of the app passes the Make editor schema', () => {
  for (const [path, json] of render({ ...app, modules: [...app.modules, fakeModule] })) {
    expect(validateSection(kindOf(path), JSON.parse(json)), path).toEqual([]);
  }
});
