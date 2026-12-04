import { postIdField } from '@/fields.js';
import { utcDate } from '@/iml.js';
import { noteInterface, noteOutput, postInterface, postOutput } from '@/outputs.js';
import { sampleNote, samplePost } from '@/samples.js';
import { ModuleType } from '@/types/make.js';
import type { ModuleDefinition, Parameter } from '@/types/make.js';

const pendingPostIdField: Parameter = { ...postIdField, help: 'The post waiting for approval. Map the ID from Watch Posts Awaiting Approval or Search Posts.' };

const approvePost: ModuleDefinition = {
  name: 'approve_post',
  typeId: ModuleType.Action,
  label: 'Approve a Post',
  description: 'Approves a post waiting for approval, at its requested time, a new time, or now.',
  crud: 'update',
  api: {
    url: '/posts/{{parameters.post_id}}/approve',
    method: 'POST',
    body: { publish_now: '{{if(parameters.publish_now; true; undefined)}}', scheduled_at: `{{if(parameters.publish_now; undefined; ${utcDate('parameters.scheduled_at').slice(2, -2)})}}` },
    response: { output: postOutput('rest', 'body') },
  },
  parameters: [],
  expect: [
    pendingPostIdField,
    { name: 'publish_now', type: 'boolean', label: 'Publish Now', default: false, help: 'Publish at once instead of at the requested time.' },
    { name: 'scheduled_at', type: 'date', label: 'New Time', time: true, help: 'Leave empty to keep the requested time. Not used with Publish Now.' },
  ] satisfies Parameter[],
  interface: postInterface,
  samples: samplePost,
};

const rejectPost: ModuleDefinition = {
  name: 'reject_post',
  typeId: ModuleType.Action,
  label: 'Reject a Post',
  description: 'Rejects a post waiting for approval; it goes back to draft.',
  crud: 'update',
  api: { url: '/posts/{{parameters.post_id}}/reject', method: 'POST', body: {}, response: { output: postOutput('rest', 'body') } },
  parameters: [],
  expect: [pendingPostIdField],
  interface: postInterface,
  samples: { ...samplePost, status: 'draft', publish_status: 'pending', published_at: null, permalink: null },
};

const addNoteToPost: ModuleDefinition = {
  name: 'add_note_to_post',
  typeId: ModuleType.Action,
  label: 'Add a Note to a Post',
  description: 'Adds a note for the team to a post.',
  crud: 'create',
  api: { url: '/posts/{{parameters.post_id}}/notes', method: 'POST', body: { body: '{{parameters.body}}' }, response: { output: noteOutput('body') } },
  parameters: [],
  expect: [postIdField, { name: 'body', type: 'text', label: 'Note', required: true, multiline: true, validate: { max: 2000 } }] satisfies Parameter[],
  interface: noteInterface,
  samples: sampleNote,
};

export const approvalActions: ModuleDefinition[] = [approvePost, rejectPost, addNoteToPost];
