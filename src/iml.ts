import type { Iml } from '@/types/make.js';

const ISO_OUTPUT = '"YYYY-MM-DDTHH:mm:ss.SSS[Z]"';

export const iml = (expression: string): Iml => `{{${expression}}}`;

export const optional = (path: string): Iml => iml(`ifempty(${path}; undefined)`);

export const optionalList = (path: string): Iml => iml(`if(length(remove(${path}; "")) > 0; remove(${path}; ""); undefined)`);

export const isoDate = (path: string): Iml =>
  iml(`if(${path}; formatDate(parseDate(${path}; "YYYY-MM-DD HH:mm:ss"; "UTC"); ${ISO_OUTPUT}; "UTC"); null)`);

export const isoDateFromIso = (path: string): Iml => iml(`if(${path}; formatDate(${path}; ${ISO_OUTPUT}; "UTC"); null)`);

export const utcDate = (path: string): Iml => iml(`if(${path}; formatDate(${path}; "YYYY-MM-DDTHH:mm:ss[Z]"; "UTC"); undefined)`);
