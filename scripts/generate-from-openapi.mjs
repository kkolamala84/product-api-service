/**
 * Generates the typed API client + contract smoke tests from an OpenAPI spec.
 *
 *   node scripts/generate-from-openapi.mjs --file openapi.json
 *   node scripts/generate-from-openapi.mjs --url https://<service>/openapi.json
 *   OPENAPI_URL=https://<owner>.github.io/<repo>/openapi.json node scripts/generate-from-openapi.mjs
 *
 * Contract tests are generated from each operation's documented `example`
 * values and assert the response status is one of the documented statuses.
 * They prove every documented endpoint exists, enforces auth, and does not
 * 500. Business assertions (field values, state transitions) belong in the
 * hand-written tests under tests/ - generation cannot invent those.
 */
import { mkdirSync, writeFileSync, readFileSync } from 'node:fs';

const args = process.argv.slice(2);
const argValue = (flag) => { const i = args.indexOf(flag); return i >= 0 ? args[i + 1] : undefined; };
const url = argValue('--url') || process.env.OPENAPI_URL;
const file = argValue('--file') || 'openapi.json';

const spec = url
  ? await (await fetch(url)).json().catch(() => { throw new Error(`Could not fetch OpenAPI spec from ${url}`); })
  : JSON.parse(readFileSync(file, 'utf8'));

const METHODS = ['get', 'post', 'put', 'patch', 'delete'];
const operations = [];
for (const path of Object.keys(spec.paths).sort()) {
  const item = spec.paths[path];
  for (const method of METHODS) {
    const op = item[method];
    if (!op) continue;
    if (!op.operationId) throw new Error(`${method.toUpperCase()} ${path} has no operationId - add one to src/openapi.js`);
    const params = [...(item.parameters || []), ...(op.parameters || [])];
    operations.push({
      operationId: op.operationId,
      method,
      path,
      summary: op.summary || '',
      secured: Boolean(op.security?.length),
      pathParams: params.filter((p) => p.in === 'path'),
      queryParams: params.filter((p) => p.in === 'query'),
      exampleBody: op.requestBody?.content?.['application/json']?.example,
      statuses: Object.keys(op.responses).map(Number).filter((s) => s < 500),
    });
  }
}
operations.sort((a, b) => a.operationId.localeCompare(b.operationId));

const header = `// AUTO-GENERATED from OpenAPI (${spec.info.title} v${spec.info.version}) by scripts/generate-from-openapi.mjs.
// Do not edit by hand. Change src/openapi.js, then run: npm run generate
`;

const clientMethods = operations.map((op) => {
  const pathArgs = op.pathParams.map((p) => `${p.name}: string | number`).join(', ');
  const hasBody = op.exampleBody !== undefined;
  const signature = [pathArgs, hasBody ? 'body: Record<string, unknown>' : '', 'options?: { params?: Record<string, string | number> }']
    .filter(Boolean).join(', ');
  let urlExpr = `'${op.path}'`;
  for (const p of op.pathParams) urlExpr += `.replace('{${p.name}}', encodeURIComponent(String(${p.name})))`;
  return `  /** ${op.method.toUpperCase()} ${op.path} - ${op.summary} */
  ${op.operationId}(${signature}): Promise<APIResponse> {
    return this.request.${op.method}(${urlExpr}, { ${hasBody ? 'data: body, ' : ''}params: options?.params });
  }`;
}).join('\n\n');

writeFileSync(new URL('../tests/generated/api-client.ts', import.meta.url), `${header}
import type { APIRequestContext, APIResponse } from '@playwright/test';

/** Generated client: one method per OpenAPI operationId. Auth headers come from the request context (see tests/fixtures.ts). */
export class ApiClient {
  constructor(private readonly request: APIRequestContext) {}

${clientMethods}
}
`);

const exampleFor = (param) => param.example ?? param.schema?.example ?? param.schema?.default ?? 1;
const contractTests = operations.map((op) => {
  const pathArgs = op.pathParams.map((p) => JSON.stringify(exampleFor(p))).join(', ');
  const queryExample = op.queryParams.length
    ? `{ params: { ${op.queryParams.map((qp) => `${qp.name}: ${JSON.stringify(exampleFor(qp))}`).join(', ')} } }`
    : '';
  const callArgs = [pathArgs, op.exampleBody !== undefined ? 'uniquify(body)' : '', queryExample].filter(Boolean).join(', ');
  const bodyDecl = op.exampleBody !== undefined ? `\n    const body = ${JSON.stringify(op.exampleBody, null, 6).replace(/\n/g, '\n    ')};` : '';
  const unauth = op.secured ? `
  test('${op.operationId} rejects unauthenticated requests with 401', async ({ anonApi }) => {${bodyDecl}
    const res = await anonApi.${op.operationId}(${callArgs});
    expect(res.status()).toBe(401);
  });` : '';
  // Sign-in itself needs real credentials, so its generated call uses the fixture credentials.
  const authCall = op.operationId === 'signIn'
    ? `const res = await anonApi.signIn({ username: process.env.AUTOMATION_USERNAME || 'automation_user', password: process.env.AUTOMATION_PASSWORD || '' });
    expect(res.status()).toBe(200);`
    : `const res = await api.${op.operationId}(${callArgs});
    expect([${op.statuses.join(', ')}]).toContain(res.status());`;
  return `${unauth}
  test('${op.operationId} (${op.method.toUpperCase()} ${op.path}) returns a documented status', async ({ api, anonApi }) => {${op.operationId === 'signIn' ? '' : bodyDecl}
    ${authCall}
  });`;
}).join('\n');

mkdirSync(new URL('../tests/generated', import.meta.url), { recursive: true });
writeFileSync(new URL('../tests/generated/contract.spec.ts', import.meta.url), `${header}
import { test, expect } from '../fixtures';

/** Makes example payloads re-runnable against a non-empty DB (unique sku per run). */
function uniquify<T extends Record<string, unknown>>(body: T): T {
  const copy: Record<string, unknown> = { ...body };
  if (typeof copy.sku === 'string') copy.sku = \`\${copy.sku}-\${Date.now()}-\${Math.floor(Math.random() * 1e6)}\`;
  return copy as T;
}

test.describe('generated contract tests (from OpenAPI examples)', () => {${contractTests}
});
`);

console.log(`generated tests/generated/api-client.ts + contract.spec.ts (${operations.length} operations)`);
