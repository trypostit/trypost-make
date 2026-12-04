import { labelsField } from '@/fields.js';
import { optional, optionalList } from '@/iml.js';
import { ideaInterface, ideaOutput, labelInterface, labelOutput } from '@/outputs.js';
import { sampleIdea, sampleLabel } from '@/samples.js';
import type { JsonObject } from '@/types/api.js';
import { ModuleType } from '@/types/make.js';
import type { InterfaceField, ModuleDefinition, Parameter } from '@/types/make.js';

const DEFAULT_LABEL_COLOR = '#6366F1';

const ideaIdField: Parameter = {
  name: 'idea_id',
  type: 'select',
  label: 'Idea ID',
  required: true,
  mode: 'edit',
  options: 'rpc://list_ideas',
  help: 'Pick an idea, or map the ID from Watch New Ideas or Search Ideas.',
};

const stageField: Parameter = { name: 'idea_stage_id', type: 'select', label: 'Stage', options: 'rpc://list_idea_stages' };

const ideaFields = [
  { name: 'title', type: 'text', label: 'Title' },
  { name: 'body', type: 'text', label: 'Body', multiline: true, help: 'HTML is kept.' },
  stageField,
  labelsField,
] satisfies Parameter[];

const ideaBody = (): JsonObject => ({
  title: optional('parameters.title'),
  body: optional('parameters.body'),
  idea_stage_id: optional('parameters.idea_stage_id'),
  label_ids: optionalList('parameters.label_ids'),
});

const action = (module: Omit<ModuleDefinition, 'typeId' | 'parameters'>): ModuleDefinition => ({ ...module, typeId: ModuleType.Action, parameters: [] });

const deletedIdeaInterface = [{ name: 'id', type: 'text', label: 'Idea ID' }] satisfies InterfaceField[];

export const ideaActions: ModuleDefinition[] = [
  action({
    name: 'create_idea',
    label: 'Create an Idea',
    description: 'Adds an idea to the ideas board.',
    crud: 'create',
    api: { url: '/ideas', method: 'POST', body: ideaBody(), response: { output: ideaOutput('body') } },
    expect: ideaFields,
    interface: ideaInterface,
    samples: sampleIdea,
  }),
  action({
    name: 'update_idea',
    label: 'Update an Idea',
    description: 'Changes the title, body, stage or labels of an idea. Empty fields are left as they are.',
    crud: 'update',
    api: { url: '/ideas/{{parameters.idea_id}}', method: 'PUT', body: ideaBody(), response: { output: ideaOutput('body') } },
    expect: [ideaIdField, ...ideaFields],
    interface: ideaInterface,
    samples: sampleIdea,
  }),
  action({
    name: 'move_idea_to_stage',
    label: 'Move an Idea to a Stage',
    description: 'Moves an idea to another stage.',
    crud: 'update',
    api: { url: '/ideas/{{parameters.idea_id}}', method: 'PUT', body: { idea_stage_id: '{{parameters.idea_stage_id}}' }, response: { output: ideaOutput('body') } },
    expect: [ideaIdField, { ...stageField, required: true }],
    interface: ideaInterface,
    samples: sampleIdea,
  }),
  action({
    name: 'delete_idea',
    label: 'Delete an Idea',
    description: 'Deletes an idea.',
    crud: 'delete',
    api: { url: '/ideas/{{parameters.idea_id}}', method: 'DELETE', response: { output: { id: '{{parameters.idea_id}}' } } },
    expect: [ideaIdField],
    interface: deletedIdeaInterface,
    samples: { id: sampleIdea.id },
  }),
  action({
    name: 'create_label',
    label: 'Create a Label',
    description: 'Creates a label.',
    crud: 'create',
    api: { url: '/labels', method: 'POST', body: { name: '{{parameters.name}}', color: `{{ifempty(parameters.color; "${DEFAULT_LABEL_COLOR}")}}` }, response: { output: labelOutput('body') } },
    expect: [
      { name: 'name', type: 'text', label: 'Name', required: true },
      { name: 'color', type: 'text', label: 'Color', default: DEFAULT_LABEL_COLOR, validate: { pattern: '^#[0-9A-Fa-f]{6}$' }, help: `Hex color like ${DEFAULT_LABEL_COLOR}.` },
    ] satisfies Parameter[],
    interface: labelInterface,
    samples: sampleLabel,
  }),
];
