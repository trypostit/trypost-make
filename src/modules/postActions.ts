import {
  attachMediaField,
  channelField,
  contentField,
  contentTypeField,
  destinationsField,
  labelsField,
  mediaField,
  metaJsonField,
  networkMetaTemp,
  optionalStatusField,
  postBody,
  postIdField,
  statusField,
} from '@/fields.js';
import { postInterface, postOutput } from '@/outputs.js';
import { samplePost } from '@/samples.js';
import { ModuleType } from '@/types/make.js';
import type { InterfaceField, ModuleDefinition, Parameter } from '@/types/make.js';

const action = (module: Omit<ModuleDefinition, 'typeId' | 'parameters'>): ModuleDefinition => ({ ...module, typeId: ModuleType.Action, parameters: [] });

const createPost = action({
  name: 'create_post',
  label: 'Create a Post',
  description: 'Creates a post on one channel: a draft, scheduled, added to the queue or published now.',
  crud: 'create',
  api: { url: '/posts', method: 'POST', temp: networkMetaTemp(), body: postBody(), response: { output: postOutput('rest', 'body') } },
  expect: [channelField, contentField, statusField, mediaField, labelsField, contentTypeField, metaJsonField] satisfies Parameter[],
  interface: postInterface,
  samples: samplePost,
});

const { social_account_id: _channel, content_type: _type, meta: _meta, ...sharedBody } = postBody();

const createPostsOnSeveralChannels = action({
  name: 'create_posts_on_several_channels',
  label: 'Create Posts on Several Channels',
  description: 'Creates the same post on several channels at once.',
  crud: 'create',
  api: { url: '/posts/batch', method: 'POST', body: { ...sharedBody, destinations: '{{parameters.destinations}}' }, response: { iterate: '{{body.posts}}', output: postOutput('rest', 'item') } },
  expect: [destinationsField, contentField, statusField, mediaField, labelsField] satisfies Parameter[],
  interface: postInterface,
  samples: samplePost,
});

const { social_account_id: _updatedChannel, status: _status, ...updatableBody } = postBody();

const updatePost = action({
  name: 'update_post',
  label: 'Update a Post',
  description: 'Changes the text, time, media, labels or settings of a post. Empty fields are left as they are.',
  crud: 'update',
  api: {
    url: '/posts/{{parameters.post_id}}',
    method: 'PUT',
    body: { ...updatableBody, status: '{{ifempty(parameters.status; undefined)}}', meta: '{{if(parameters.meta_json; parseJSON(parameters.meta_json); undefined)}}' },
    response: { output: postOutput('rest', 'body') },
  },
  expect: [postIdField, contentField, optionalStatusField, mediaField, labelsField, contentTypeField, metaJsonField] satisfies Parameter[],
  interface: postInterface,
  samples: samplePost,
});

const deletePost = action({
  name: 'delete_post',
  label: 'Delete a Post',
  description: 'Deletes a post.',
  crud: 'delete',
  api: { url: '/posts/{{parameters.post_id}}', method: 'DELETE', response: { output: { id: '{{parameters.post_id}}' } } },
  expect: [postIdField],
  interface: [{ name: 'id', type: 'text', label: 'Post ID' }] satisfies InterfaceField[],
  samples: { id: samplePost.id },
});

const attachMediaToPost = action({
  name: 'attach_media_to_post',
  label: 'Attach Media to a Post',
  description: 'Adds up to 10 images, videos or PDFs from public URLs, and lists any URL TryPost could not add.',
  crud: 'update',
  api: {
    url: '/posts/{{parameters.post_id}}/media/from-url',
    method: 'POST',
    body: { urls: '{{parameters.media}}' },
    response: { output: { ...postOutput('rest', 'body.post'), attached_count: '{{body.attached_count}}', failed_urls: '{{body.failed_urls}}' } },
  },
  expect: [postIdField, attachMediaField],
  interface: [
    ...postInterface,
    { name: 'attached_count', type: 'uinteger', label: 'Media Added' },
    { name: 'failed_urls', type: 'array', label: 'URLs Not Added', spec: { type: 'text', label: 'URL' } },
  ] satisfies InterfaceField[],
  samples: { ...samplePost, attached_count: 1, failed_urls: [] },
});

export const postActions: ModuleDefinition[] = [createPost, createPostsOnSeveralChannels, updatePost, deletePost, attachMediaToPost];
