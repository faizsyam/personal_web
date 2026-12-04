/**
 * Minimal JSON Schema checker for the subset /openapi.json uses:
 * type, properties, required, additionalProperties:false, items, enum,
 * $ref (#/components/schemas/...) and the uri / date / email formats.
 * Dependency-free on purpose; good enough to catch drift between
 * src/agent/api.ts and src/agent/openapi.ts.
 */
type Schema = Record<string, any>;

const FORMATS: Record<string, (v: string) => boolean> = {
  uri: v => /^(https?|mailto):/.test(v) && !/\s/.test(v),
  date: v => /^\d{4}-\d{2}-\d{2}$/.test(v),
  email: v => /^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(v),
};

function typeOf(v: unknown): string {
  if (Array.isArray(v)) return 'array';
  if (v === null) return 'null';
  if (typeof v === 'number') return Number.isInteger(v) ? 'integer' : 'number';
  return typeof v;
}

export function validateAgainst(value: unknown, schema: Schema, root: Schema, path = '$'): string[] {
  if (schema.$ref) {
    const name = String(schema.$ref).replace('#/components/schemas/', '');
    const target = root.components?.schemas?.[name];
    if (!target) return [`${path}: unresolved $ref ${schema.$ref}`];
    return validateAgainst(value, target, root, path);
  }
  const errors: string[] = [];
  const t = typeOf(value);
  if (schema.type) {
    const ok = schema.type === t || (schema.type === 'number' && t === 'integer');
    if (!ok) return [`${path}: expected ${schema.type}, got ${t}`];
  }
  if (schema.enum && !schema.enum.includes(value)) errors.push(`${path}: ${JSON.stringify(value)} not in ${JSON.stringify(schema.enum)}`);
  if (schema.format && typeof value === 'string' && FORMATS[schema.format] && !FORMATS[schema.format](value)) {
    errors.push(`${path}: "${value}" is not a valid ${schema.format}`);
  }
  if (t === 'object') {
    const obj = value as Record<string, unknown>;
    for (const r of schema.required ?? []) if (!(r in obj)) errors.push(`${path}: missing required "${r}"`);
    for (const [k, v] of Object.entries(obj)) {
      const sub = schema.properties?.[k];
      if (sub) errors.push(...validateAgainst(v, sub, root, `${path}.${k}`));
      else if (schema.additionalProperties === false) errors.push(`${path}: unexpected property "${k}" (not in the OpenAPI schema)`);
    }
  }
  if (t === 'array' && schema.items) {
    (value as unknown[]).forEach((v, i) => errors.push(...validateAgainst(v, schema.items, root, `${path}[${i}]`)));
  }
  return errors;
}

/** Structural checks on the OpenAPI document itself. */
export function validateOpenApiDoc(doc: Schema): string[] {
  const errors: string[] = [];
  if (!/^3\.1\.\d+$/.test(doc.openapi ?? '')) errors.push('openapi must be 3.1.x');
  if (!doc.info?.title || !doc.info?.version) errors.push('info.title and info.version are required');
  if (!doc.paths || !Object.keys(doc.paths).length) errors.push('paths must not be empty');
  const ops = new Set<string>();
  for (const [p, item] of Object.entries<Schema>(doc.paths ?? {})) {
    if (!p.startsWith('/')) errors.push(`path ${p} must start with /`);
    const params = [...p.matchAll(/\{(\w+)\}/g)].map(m => m[1]);
    for (const name of params) {
      if (!(item.parameters ?? []).some((x: Schema) => x.name === name && x.in === 'path' && x.required)) {
        errors.push(`path ${p} has no required path parameter "${name}"`);
      }
    }
    for (const [method, op] of Object.entries<Schema>(item)) {
      if (method === 'parameters') continue;
      if (!op.operationId) errors.push(`${method.toUpperCase()} ${p} has no operationId`);
      else if (ops.has(op.operationId)) errors.push(`duplicate operationId ${op.operationId}`);
      else ops.add(op.operationId);
      if (!op.responses || !Object.keys(op.responses).length) errors.push(`${method.toUpperCase()} ${p} has no responses`);
    }
  }
  // Every $ref anywhere must resolve.
  const walk = (v: unknown, at: string) => {
    if (Array.isArray(v)) return v.forEach((x, i) => walk(x, `${at}[${i}]`));
    if (v && typeof v === 'object') {
      const o = v as Schema;
      if (typeof o.$ref === 'string' && !doc.components?.schemas?.[o.$ref.replace('#/components/schemas/', '')]) {
        errors.push(`${at}: unresolved $ref ${o.$ref}`);
      }
      for (const [k, x] of Object.entries(o)) walk(x, `${at}.${k}`);
    }
  };
  walk(doc, '$');
  return errors;
}
