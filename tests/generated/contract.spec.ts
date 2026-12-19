// AUTO-GENERATED from OpenAPI (Product API Service v1.0.0) by scripts/generate-from-openapi.mjs.
// Do not edit by hand. Change src/openapi.js, then run: npm run generate

import { test, expect } from '../fixtures';

/** Makes example payloads re-runnable against a non-empty DB (unique sku per run). */
function uniquify<T extends Record<string, unknown>>(body: T): T {
  const copy: Record<string, unknown> = { ...body };
  if (typeof copy.sku === 'string') copy.sku = `${copy.sku}-${Date.now()}-${Math.floor(Math.random() * 1e6)}`;
  return copy as T;
}

test.describe('generated contract tests (from OpenAPI examples)', () => {
  test('createProduct rejects unauthenticated requests with 401', async ({ anonApi }) => {
    const body = {
          "sku": "SKU-EXAMPLE-001",
          "name": "Example Widget",
          "description": "A widget used by generated contract tests",
          "price": 19.99,
          "stock": 10
    };
    const res = await anonApi.createProduct(uniquify(body));
    expect(res.status()).toBe(401);
  });
  test('createProduct (POST /api/products) returns a documented status', async ({ api, anonApi }) => {
    const body = {
          "sku": "SKU-EXAMPLE-001",
          "name": "Example Widget",
          "description": "A widget used by generated contract tests",
          "price": 19.99,
          "stock": 10
    };
    const res = await api.createProduct(uniquify(body));
    expect([201, 400, 401, 409]).toContain(res.status());
  });

  test('deleteProduct rejects unauthenticated requests with 401', async ({ anonApi }) => {
    const res = await anonApi.deleteProduct(999999999);
    expect(res.status()).toBe(401);
  });
  test('deleteProduct (DELETE /api/products/{id}) returns a documented status', async ({ api, anonApi }) => {
    const res = await api.deleteProduct(999999999);
    expect([204, 401, 404]).toContain(res.status());
  });

  test('getHealth (GET /health) returns a documented status', async ({ api, anonApi }) => {
    const res = await api.getHealth();
    expect([200]).toContain(res.status());
  });

  test('getProduct rejects unauthenticated requests with 401', async ({ anonApi }) => {
    const res = await anonApi.getProduct(999999999);
    expect(res.status()).toBe(401);
  });
  test('getProduct (GET /api/products/{id}) returns a documented status', async ({ api, anonApi }) => {
    const res = await api.getProduct(999999999);
    expect([200, 401, 404]).toContain(res.status());
  });

  test('listProducts rejects unauthenticated requests with 401', async ({ anonApi }) => {
    const res = await anonApi.listProducts({ params: { limit: 50, offset: 0 } });
    expect(res.status()).toBe(401);
  });
  test('listProducts (GET /api/products) returns a documented status', async ({ api, anonApi }) => {
    const res = await api.listProducts({ params: { limit: 50, offset: 0 } });
    expect([200, 401]).toContain(res.status());
  });

  test('searchProducts rejects unauthenticated requests with 401', async ({ anonApi }) => {
    const res = await anonApi.searchProducts({ params: { q: "Widget", limit: 50, offset: 0 } });
    expect(res.status()).toBe(401);
  });
  test('searchProducts (GET /api/products/search) returns a documented status', async ({ api, anonApi }) => {
    const res = await api.searchProducts({ params: { q: "Widget", limit: 50, offset: 0 } });
    expect([200, 400, 401]).toContain(res.status());
  });

  test('signIn (POST /api/auth/signin) returns a documented status', async ({ api, anonApi }) => {
    const res = await anonApi.signIn({ username: process.env.AUTOMATION_USERNAME || 'automation_user', password: process.env.AUTOMATION_PASSWORD || '' });
    expect(res.status()).toBe(200);
  });

  test('updateProduct rejects unauthenticated requests with 401', async ({ anonApi }) => {
    const body = {
          "sku": "SKU-EXAMPLE-001",
          "name": "Updated Widget",
          "description": "A widget used by generated contract tests",
          "price": 24.99,
          "stock": 10
    };
    const res = await anonApi.updateProduct(999999999, uniquify(body));
    expect(res.status()).toBe(401);
  });
  test('updateProduct (PUT /api/products/{id}) returns a documented status', async ({ api, anonApi }) => {
    const body = {
          "sku": "SKU-EXAMPLE-001",
          "name": "Updated Widget",
          "description": "A widget used by generated contract tests",
          "price": 24.99,
          "stock": 10
    };
    const res = await api.updateProduct(999999999, uniquify(body));
    expect([200, 400, 401, 404, 409]).toContain(res.status());
  });
});
