import type { JsonObject, JsonValue } from '@/types/api.js';

export type Iml = string;

export enum ModuleType {
  Trigger = 1,
  Action = 4,
  Search = 9,
  InstantTrigger = 10,
  Universal = 12,
}

export type Communication = JsonObject | JsonObject[];

export type ParameterType =
  | 'text'
  | 'select'
  | 'date'
  | 'boolean'
  | 'array'
  | 'collection'
  | 'integer'
  | 'uinteger'
  | 'number'
  | 'url'
  | 'password'
  | 'any'
  | 'hidden';

export type SelectOption = { value: string; label: string; nested?: Parameter[] | string };

export type SelectStore = { store: string; nested?: Parameter[] | string; label?: string; value?: string; placeholder?: string };

export type SelectOptions = SelectOption[] | string | SelectStore;

export type Parameter = {
  name: string;
  type: ParameterType;
  label: string;
  required?: boolean;
  help?: string;
  default?: JsonValue;
  advanced?: boolean;
  multiline?: boolean;
  multiple?: boolean;
  time?: boolean;
  mode?: 'edit';
  options?: SelectOptions;
  spec?: Parameter | Parameter[];
  validate?: JsonObject;
};

export type ArrayItemSpec = { type: ParameterType; label?: string };

export type InterfaceField = { name: string; type: ParameterType; label: string; time?: boolean; spec?: InterfaceField[] | ArrayItemSpec };

export type ModuleDefinition = {
  name: string;
  typeId: ModuleType;
  label: string;
  description: string;
  webhook?: string;
  crud?: 'create' | 'read' | 'update' | 'delete';
  api: Communication;
  parameters: Parameter[];
  expect: Parameter[];
  interface: InterfaceField[];
  samples: JsonObject;
  epoch?: JsonObject;
};

export type RpcDefinition = { name: string; label: string; api: Communication; parameters: Parameter[] };

export type WebhookDefinition = {
  name: string;
  label: string;
  api: JsonObject;
  parameters: Parameter[];
  attach: JsonObject;
  detach: Communication;
};

export type ConnectionDefinition = { label: string; api: JsonObject; parameters: Parameter[] };

export type AppDefinition = {
  base: JsonObject;
  connection: ConnectionDefinition;
  webhooks: WebhookDefinition[];
  rpcs: RpcDefinition[];
  modules: ModuleDefinition[];
};
