import { readFileSync, statSync } from 'node:fs';

import { expect, test } from 'vitest';

const ICON = 'assets/icon.png';

const PNG_SIGNATURE = [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a];

test('the icon is a 512×512 PNG under 500 kB', () => {
  const bytes = readFileSync(ICON);

  expect([...bytes.subarray(0, 8)]).toEqual(PNG_SIGNATURE);
  expect(bytes.subarray(12, 16).toString('ascii')).toBe('IHDR');
  expect(bytes.readUInt32BE(16)).toBe(512);
  expect(bytes.readUInt32BE(20)).toBe(512);
  expect(statSync(ICON).size).toBeLessThan(500 * 1024);
});

test('the app documentation exists and names the connection steps', () => {
  const docs = readFileSync('src/docs.md', 'utf8');

  expect(docs).toContain('API key');
  expect(docs).toContain('Settings > Integrations > API');
});
