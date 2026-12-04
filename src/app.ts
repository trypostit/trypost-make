import { base } from '@/base.js';
import { connection } from '@/connection.js';
import { approvalActions } from '@/modules/approvalActions.js';
import { ideaActions } from '@/modules/ideaActions.js';
import { instantTriggers } from '@/modules/instantTriggers.js';
import { pollingTriggers } from '@/modules/pollingTriggers.js';
import { postActions } from '@/modules/postActions.js';
import { reportActions } from '@/modules/reportActions.js';
import { searches } from '@/modules/searches.js';
import { universal } from '@/modules/universal.js';
import { rpcs } from '@/rpcs.js';
import type { AppDefinition } from '@/types/make.js';
import { webhooks } from '@/webhooks.js';

export const app: AppDefinition = {
  base,
  connection,
  webhooks,
  rpcs,
  modules: [...instantTriggers, ...pollingTriggers, ...postActions, ...approvalActions, ...ideaActions, ...reportActions, ...searches, universal],
};
