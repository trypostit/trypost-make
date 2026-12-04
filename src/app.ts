import { base } from '@/base.js';
import { connection } from '@/connection.js';
import { rpcs } from '@/rpcs.js';
import type { AppDefinition } from '@/types/make.js';

export const app: AppDefinition = {
  base,
  connection,
  webhooks: [],
  rpcs,
  modules: [],
};
