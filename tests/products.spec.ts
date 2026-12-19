import { test, expect } from './fixtures';

/** Hand-written business tests: real state transitions the generator cannot invent. */
const uniqueSku = () => `SKU-TEST-${Date.now()}-${Math.floor(Math.random() * 1e6)}`;

test.describe('product CRUD lifecycle', () => {
  test('create -> get -> list -> update -> delete -> get 404', async ({ api }) => {
    const sku = uniqueSku();
    const createRes = await api.createProduct({ sku, name: 'Lifecycle Widget', description: 'v1', price: 10.5, stock: 3 });
    expect(createRes.status()).toBe(201);
    const created = await createRes.json();
    expect(created).toMatchObject({ sku, name: 'Lifecycle Widget', price: 10.5, stock: 3 });
    expect(created.id).toBeGreaterThan(0);

    const getRes = await api.getProduct(created.id);
    expect(getRes.status()).toBe(200);
    expect(await getRes.json()).toMatchObject({ id: created.id, sku });

    const listRes = await api.listProducts({ params: { limit: 200 } });
    expect(listRes.status()).toBe(200);
    const page = await listRes.json();
    expect(page.items.some((p: { id: number }) => p.id === created.id)).toBe(true);

    const putRes = await api.updateProduct(created.id, { sku, name: 'Lifecycle Widget v2', description: 'v2', price: 12, stock: 7 });
    expect(putRes.status()).toBe(200);
    expect(await putRes.json()).toMatchObject({ name: 'Lifecycle Widget v2', price: 12, stock: 7 });

    const delRes = await api.deleteProduct(created.id);
    expect(delRes.status()).toBe(204);

    const goneRes = await api.getProduct(created.id);
    expect(goneRes.status()).toBe(404);
  });

  test('duplicate sku is a 409, invalid payload is a 400 with details', async ({ api }) => {
    const sku = uniqueSku();
    const first = await api.createProduct({ sku, name: 'First', price: 1 });
    expect(first.status()).toBe(201);
    const created = await first.json();
    try {
      const dup = await api.createProduct({ sku, name: 'Duplicate', price: 2 });
      expect(dup.status()).toBe(409);

      const invalid = await api.createProduct({ sku: '', name: '', price: -5 });
      expect(invalid.status()).toBe(400);
      expect((await invalid.json()).error.details.length).toBeGreaterThan(0);
    } finally {
      await api.deleteProduct(created.id);
    }
  });

  test('updating or deleting a missing product is a 404', async ({ api }) => {
    const missingId = 999_999_999;
    expect((await api.updateProduct(missingId, { sku: uniqueSku(), name: 'Ghost', price: 1 })).status()).toBe(404);
    expect((await api.deleteProduct(missingId)).status()).toBe(404);
  });
});

test.describe('product search', () => {
  test('search matches name/sku/description case-insensitively and requires q', async ({ api }) => {
    const marker = `Zebra${Date.now()}`;
    const created = await (await api.createProduct({
      sku: uniqueSku(), name: `${marker} Gadget`, description: 'searchable', price: 3,
    })).json();
    try {
      const res = await api.searchProducts({ params: { q: marker.toLowerCase() } });
      expect(res.status()).toBe(200);
      const page = await res.json();
      expect(page.items.some((p: { id: number }) => p.id === created.id)).toBe(true);

      const noMatch = await api.searchProducts({ params: { q: 'no-such-product-xyz' } });
      expect(noMatch.status()).toBe(200);
      expect((await noMatch.json()).total).toBe(0);

      const missingQ = await api.searchProducts();
      expect(missingQ.status()).toBe(400);
    } finally {
      await api.deleteProduct(created.id);
    }
  });
});
