import { existsSync, readFileSync } from 'node:fs';

import { Make } from '@makehq/sdk';

import { app } from '@/app.js';
import { fakeClient } from '@/test/fixtures/fakeClient.js';
import type { ManagementClient, UploadTarget } from '@/upload/client.js';
import { uploadApp } from '@/upload/upload.js';

const ZONE = /^[a-z0-9-]+\.make\.com$/;

const flags = new Set(process.argv.slice(2));

const dryRun = flags.has('--dry-run');

const required = (name: string): string => {
  const value = process.env[name];

  if (value === undefined || value.trim() === '') {
    throw new Error(`${name} is missing from .env.local`);
  }

  return value.trim();
};

const realClient = (): ManagementClient => {
  const zone = required('MAKE_ZONE');

  if (!ZONE.test(zone)) {
    throw new Error('MAKE_ZONE must look like us1.make.com');
  }

  const make = new Make(required('MAKE_API_KEY'), zone);

  return { ...make.sdk, fetch: make.fetch.bind(make) };
};

if (existsSync('.env.local')) {
  process.loadEnvFile('.env.local');
}

const target: UploadTarget = {
  appName: process.env.MAKE_APP_NAME?.trim() || 'trypost-testing',
  appVersion: Number(process.env.MAKE_APP_VERSION ?? '1'),
  confirmPublicApp: flags.has('--confirm-public-app'),
};

const client = dryRun ? fakeClient({ app: { name: target.appName, version: target.appVersion, public: false } }) : realClient();

const assets = { icon: new Uint8Array(readFileSync('assets/icon.png')), docs: readFileSync('src/docs.md', 'utf8') };

const report = await uploadApp(client, target, app, assets);

for (const step of report.steps) {
  console.log(`${step.status.padEnd(7)} ${step.name}${step.detail === undefined ? '' : ` — ${step.detail}`}`);
}

const manualSteps = report.steps.filter((step) => step.status === 'skipped').length;

if (!report.ok) {
  console.log('Upload stopped.');
} else if (manualSteps > 0) {
  console.log(`Uploaded ${target.appName} v${target.appVersion}; ${manualSteps} manual steps left (marked skipped above).`);
} else {
  console.log(`Uploaded ${target.appName} v${target.appVersion}.`);
}

process.exitCode = report.ok ? 0 : 1;
