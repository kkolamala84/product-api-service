// AUTO-GENERATED from OpenAPI (Product API Service v1.0.0) by scripts/generate-from-openapi.mjs.
// Do not edit by hand. Change src/openapi.js, then run: npm run generate

import type { APIRequestContext, APIResponse } from '@playwright/test';

/** Generated client: one method per OpenAPI operationId. Auth headers come from the request context (see tests/fixtures.ts). */
export class ApiClient {
  constructor(private readonly request: APIRequestContext) {}

  /** POST /api/products - Create a product */
  createProduct(body: Record<string, unknown>, options?: { params?: Record<string, string | number> }): Promise<APIResponse> {
    return this.request.post('/api/products', { data: body, params: options?.params });
  }

  /** DELETE /api/products/{id} - Delete a product */
  deleteProduct(id: string | number, options?: { params?: Record<string, string | number> }): Promise<APIResponse> {
    return this.request.delete('/api/products/{id}'.replace('{id}', encodeURIComponent(String(id))), { params: options?.params });
  }

  /** GET /health - Health check */
  getHealth(options?: { params?: Record<string, string | number> }): Promise<APIResponse> {
    return this.request.get('/health', { params: options?.params });
  }

  /** GET /api/products/{id} - Get a product by id */
  getProduct(id: string | number, options?: { params?: Record<string, string | number> }): Promise<APIResponse> {
    return this.request.get('/api/products/{id}'.replace('{id}', encodeURIComponent(String(id))), { params: options?.params });
  }

  /** GET /api/products - List products */
  listProducts(options?: { params?: Record<string, string | number> }): Promise<APIResponse> {
    return this.request.get('/api/products', { params: options?.params });
  }

  /** GET /api/products/search - Search products by sku, name, or description */
  searchProducts(options?: { params?: Record<string, string | number> }): Promise<APIResponse> {
    return this.request.get('/api/products/search', { params: options?.params });
  }

  /** POST /api/auth/signin - Sign in and get a Bearer token */
  signIn(body: Record<string, unknown>, options?: { params?: Record<string, string | number> }): Promise<APIResponse> {
    return this.request.post('/api/auth/signin', { data: body, params: options?.params });
  }

  /** PUT /api/products/{id} - Replace a product (full update) */
  updateProduct(id: string | number, body: Record<string, unknown>, options?: { params?: Record<string, string | number> }): Promise<APIResponse> {
    return this.request.put('/api/products/{id}'.replace('{id}', encodeURIComponent(String(id))), { data: body, params: options?.params });
  }
}
