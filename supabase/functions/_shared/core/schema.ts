// A tiny schema helper so each Claude response shape is written once and gives
// both the JSON schema sent to the API (structured outputs) and a full
// validator. Structured outputs don't support numeric, length or array-size
// constraints, so those are stripped from the API schema and checked here.

export type Schema =
  | { kind: 'string'; minLength?: number; maxLength?: number }
  | { kind: 'number'; integer?: boolean; min?: number; max?: number }
  | { kind: 'boolean' }
  | { kind: 'enum'; values: readonly string[] }
  | { kind: 'array'; items: Schema; minItems?: number; maxItems?: number }
  | { kind: 'object'; properties: Readonly<Record<string, Schema>>; optional?: readonly string[] };

export const s = {
  string: (o: { minLength?: number; maxLength?: number } = {}): Schema => ({ kind: 'string', ...o }),
  integer: (o: { min?: number; max?: number } = {}): Schema => ({ kind: 'number', integer: true, ...o }),
  number: (o: { min?: number; max?: number } = {}): Schema => ({ kind: 'number', ...o }),
  boolean: (): Schema => ({ kind: 'boolean' }),
  enum: (values: readonly string[]): Schema => ({ kind: 'enum', values }),
  array: (items: Schema, o: { minItems?: number; maxItems?: number } = {}): Schema => ({ kind: 'array', items, ...o }),
  /** `optional` keys may be left out; every other one has to be there. */
  object: (properties: Record<string, Schema>, o: { optional?: readonly string[] } = {}): Schema => ({ kind: 'object', properties, ...o }),
};

/** JSON schema for `output_config.format`, without unsupported constraints. */
export function toJsonSchema(schema: Schema): Record<string, unknown> {
  switch (schema.kind) {
    case 'string':
      return { type: 'string' };
    case 'number':
      return { type: schema.integer ? 'integer' : 'number' };
    case 'boolean':
      return { type: 'boolean' };
    case 'enum':
      return { type: 'string', enum: [...schema.values] };
    case 'array':
      return { type: 'array', items: toJsonSchema(schema.items) };
    case 'object':
      return {
        type: 'object',
        properties: Object.fromEntries(Object.entries(schema.properties).map(([k, v]) => [k, toJsonSchema(v)])),
        required: Object.keys(schema.properties).filter((k) => !schema.optional?.includes(k)),
        additionalProperties: false,
      };
  }
}

/**
 * Stage 53: the same shape with every text limit a little longer (Spanish runs
 * about a quarter longer than English for the same words).
 */
export function roomier(schema: Schema, factor: number): Schema {
  switch (schema.kind) {
    case 'string':
      return schema.maxLength === undefined ? schema : { ...schema, maxLength: Math.ceil(schema.maxLength * factor) };
    case 'array':
      return { ...schema, items: roomier(schema.items, factor) };
    case 'object':
      return { ...schema, properties: Object.fromEntries(Object.entries(schema.properties).map(([k, v]) => [k, roomier(v, factor)])) };
    default:
      return schema;
  }
}

/** Returns a list of problems; empty means valid. */
export function validate(schema: Schema, value: unknown, path = '$'): string[] {
  switch (schema.kind) {
    case 'string': {
      if (typeof value !== 'string') return [`${path}: expected string`];
      const len = value.trim().length;
      const errors: string[] = [];
      if (schema.minLength !== undefined && len < schema.minLength) errors.push(`${path}: too short`);
      if (schema.maxLength !== undefined && value.length > schema.maxLength) errors.push(`${path}: too long`);
      return errors;
    }
    case 'number': {
      if (typeof value !== 'number' || !Number.isFinite(value)) return [`${path}: expected number`];
      const errors: string[] = [];
      if (schema.integer && !Number.isInteger(value)) errors.push(`${path}: expected integer`);
      if (schema.min !== undefined && value < schema.min) errors.push(`${path}: below ${schema.min}`);
      if (schema.max !== undefined && value > schema.max) errors.push(`${path}: above ${schema.max}`);
      return errors;
    }
    case 'boolean':
      return typeof value === 'boolean' ? [] : [`${path}: expected boolean`];
    case 'enum':
      return typeof value === 'string' && schema.values.includes(value) ? [] : [`${path}: not one of ${schema.values.join(', ')}`];
    case 'array': {
      if (!Array.isArray(value)) return [`${path}: expected array`];
      const errors: string[] = [];
      if (schema.minItems !== undefined && value.length < schema.minItems) errors.push(`${path}: too few items`);
      if (schema.maxItems !== undefined && value.length > schema.maxItems) errors.push(`${path}: too many items`);
      value.forEach((item, i) => errors.push(...validate(schema.items, item, `${path}[${i}]`)));
      return errors;
    }
    case 'object': {
      if (!value || typeof value !== 'object' || Array.isArray(value)) return [`${path}: expected object`];
      const record = value as Record<string, unknown>;
      const errors: string[] = [];
      for (const [key, child] of Object.entries(schema.properties)) {
        if (!(key in record)) {
          if (!schema.optional?.includes(key)) errors.push(`${path}.${key}: missing`);
        } else errors.push(...validate(child, record[key], `${path}.${key}`));
      }
      for (const key of Object.keys(record)) {
        if (!(key in schema.properties)) errors.push(`${path}.${key}: unexpected`);
      }
      return errors;
    }
  }
}
