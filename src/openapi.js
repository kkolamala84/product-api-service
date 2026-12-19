/**
 * Single source of truth for the API contract.
 *
 * Adding/changing an endpoint = change the route AND this spec in the same PR,
 * then run `npm run generate`. CI regenerates the client + contract tests from
 * the running service's /openapi.json and fails the PR if the committed
 * generated files are stale. The `example` values below are what the test
 * generator uses to build calls, so keep them valid.
 */
const errorResponse = (description) => ({
  description,
  content: { 'application/json': { schema: { $ref: '#/components/schemas/Error' } } },
});

const productExample = {
  sku: 'SKU-EXAMPLE-001',
  name: 'Example Widget',
  description: 'A widget used by generated contract tests',
  price: 19.99,
  stock: 10,
};

module.exports = {
  openapi: '3.0.3',
  info: {
    title: 'Product API Service',
    version: '1.0.0',
    description:
      'Authenticated Product CRUD API. Sign in via POST /api/auth/signin, then send ' +
      '`Authorization: Bearer <accessToken>` on every product endpoint.',
  },
  servers: [{ url: 'http://localhost:3000', description: 'Local / ephemeral CI service' }],
  tags: [
    { name: 'Auth', description: 'Sign-in and token issuance' },
    { name: 'Products', description: 'Product CRUD (Bearer token required)' },
    { name: 'System', description: 'Health' },
  ],
  paths: {
    '/health': {
      get: {
        tags: ['System'], operationId: 'getHealth', summary: 'Health check',
        responses: { 200: { description: 'Service is up', content: { 'application/json': { schema: { type: 'object', properties: { status: { type: 'string', example: 'ok' } } } } } } },
      },
    },
    '/api/auth/signin': {
      post: {
        tags: ['Auth'], operationId: 'signIn', summary: 'Sign in and get a Bearer token',
        requestBody: {
          required: true,
          content: { 'application/json': { schema: { $ref: '#/components/schemas/SignInRequest' },
            example: { username: 'automation_user', password: '<from .env locally / AUTOMATION_PASSWORD secret in CI>' } } },
        },
        responses: {
          200: { description: 'Token issued', content: { 'application/json': { schema: { $ref: '#/components/schemas/SignInResponse' } } } },
          400: errorResponse('Missing username/password'),
          401: errorResponse('Invalid credentials'),
        },
      },
    },
    '/api/products': {
      post: {
        tags: ['Products'], operationId: 'createProduct', summary: 'Create a product',
        security: [{ bearerAuth: [] }],
        requestBody: { required: true, content: { 'application/json': { schema: { $ref: '#/components/schemas/ProductInput' }, example: productExample } } },
        responses: {
          201: { description: 'Created', content: { 'application/json': { schema: { $ref: '#/components/schemas/Product' } } } },
          400: errorResponse('Validation error'), 401: errorResponse('Missing/invalid token'), 409: errorResponse('sku already exists'),
        },
      },
      get: {
        tags: ['Products'], operationId: 'listProducts', summary: 'List products',
        security: [{ bearerAuth: [] }],
        parameters: [
          { name: 'limit', in: 'query', schema: { type: 'integer', default: 50, minimum: 1, maximum: 200 }, example: 50 },
          { name: 'offset', in: 'query', schema: { type: 'integer', default: 0, minimum: 0 }, example: 0 },
        ],
        responses: {
          200: { description: 'Product page', content: { 'application/json': { schema: { $ref: '#/components/schemas/ProductPage' } } } },
          401: errorResponse('Missing/invalid token'),
        },
      },
    },
    '/api/products/search': {
      get: {
        tags: ['Products'], operationId: 'searchProducts', summary: 'Search products by sku, name, or description',
        security: [{ bearerAuth: [] }],
        parameters: [
          { name: 'q', in: 'query', required: true, schema: { type: 'string', minLength: 1 }, example: 'Widget', description: 'Case-insensitive substring match on sku, name, and description' },
          { name: 'limit', in: 'query', schema: { type: 'integer', default: 50, minimum: 1, maximum: 200 }, example: 50 },
          { name: 'offset', in: 'query', schema: { type: 'integer', default: 0, minimum: 0 }, example: 0 },
        ],
        responses: {
          200: { description: 'Matching product page', content: { 'application/json': { schema: { $ref: '#/components/schemas/ProductPage' } } } },
          400: errorResponse('Missing query parameter q'), 401: errorResponse('Missing/invalid token'),
        },
      },
    },
    '/api/products/{id}': {
      parameters: [{ name: 'id', in: 'path', required: true, schema: { type: 'integer' }, example: 999999999, description: 'Generated contract tests use a non-existent id so they never mutate real data; happy-path CRUD is covered by hand-written tests.' }],
      get: {
        tags: ['Products'], operationId: 'getProduct', summary: 'Get a product by id',
        security: [{ bearerAuth: [] }],
        responses: {
          200: { description: 'Product', content: { 'application/json': { schema: { $ref: '#/components/schemas/Product' } } } },
          401: errorResponse('Missing/invalid token'), 404: errorResponse('Not found'),
        },
      },
      put: {
        tags: ['Products'], operationId: 'updateProduct', summary: 'Replace a product (full update)',
        security: [{ bearerAuth: [] }],
        requestBody: { required: true, content: { 'application/json': { schema: { $ref: '#/components/schemas/ProductInput' }, example: { ...productExample, name: 'Updated Widget', price: 24.99 } } } },
        responses: {
          200: { description: 'Updated product', content: { 'application/json': { schema: { $ref: '#/components/schemas/Product' } } } },
          400: errorResponse('Validation error'), 401: errorResponse('Missing/invalid token'),
          404: errorResponse('Not found'), 409: errorResponse('sku already exists'),
        },
      },
      delete: {
        tags: ['Products'], operationId: 'deleteProduct', summary: 'Delete a product',
        security: [{ bearerAuth: [] }],
        responses: {
          204: { description: 'Deleted' },
          401: errorResponse('Missing/invalid token'), 404: errorResponse('Not found'),
        },
      },
    },
  },
  components: {
    securitySchemes: {
      bearerAuth: { type: 'http', scheme: 'bearer', bearerFormat: 'JWT' },
    },
    schemas: {
      SignInRequest: {
        type: 'object', required: ['username', 'password'],
        properties: { username: { type: 'string', example: 'automation_user' }, password: { type: 'string', format: 'password' } },
      },
      SignInResponse: {
        type: 'object', required: ['accessToken', 'tokenType'],
        properties: { accessToken: { type: 'string' }, tokenType: { type: 'string', example: 'Bearer' }, expiresIn: { type: 'string', example: '1h' } },
      },
      ProductInput: {
        type: 'object', required: ['sku', 'name', 'price'],
        properties: {
          sku: { type: 'string', example: 'SKU-EXAMPLE-001' },
          name: { type: 'string', example: 'Example Widget' },
          description: { type: 'string' },
          price: { type: 'number', minimum: 0, example: 19.99 },
          stock: { type: 'integer', minimum: 0, example: 10 },
        },
      },
      Product: {
        type: 'object', required: ['id', 'sku', 'name', 'price', 'stock', 'createdAt', 'updatedAt'],
        properties: {
          id: { type: 'integer', example: 1 }, sku: { type: 'string' }, name: { type: 'string' },
          description: { type: 'string' }, price: { type: 'number' }, stock: { type: 'integer' },
          createdAt: { type: 'string', format: 'date-time' }, updatedAt: { type: 'string', format: 'date-time' },
        },
      },
      ProductPage: {
        type: 'object', required: ['items', 'total', 'limit', 'offset'],
        properties: {
          items: { type: 'array', items: { $ref: '#/components/schemas/Product' } },
          total: { type: 'integer' }, limit: { type: 'integer' }, offset: { type: 'integer' },
        },
      },
      Error: {
        type: 'object', required: ['error'],
        properties: { error: { type: 'object', required: ['code', 'message'],
          properties: { code: { type: 'string' }, message: { type: 'string' }, details: { type: 'array', items: { type: 'string' } } } } },
      },
    },
  },
};
