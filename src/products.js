const express = require('express');
const { rowToProduct } = require('./db');
const { requireAuth } = require('./auth');
// products.js - Express router for /products endpoints.
function validateProduct(body) {
  const details = [];
  if (!body || typeof body !== 'object') return ['body must be a JSON object'];
  if (typeof body.sku !== 'string' || !body.sku.trim()) details.push('sku is a required non-empty string');
  if (typeof body.name !== 'string' || !body.name.trim()) details.push('name is a required non-empty string');
  if (body.description !== undefined && typeof body.description !== 'string') details.push('description must be a string');
  if (typeof body.price !== 'number' || !Number.isFinite(body.price) || body.price < 0) details.push('price is a required number >= 0');
  if (body.stock !== undefined && (!Number.isInteger(body.stock) || body.stock < 0)) details.push('stock must be an integer >= 0');
  return details;
}

function parseId(req, res) {
  const id = Number(req.params.id);
  if (!Number.isInteger(id) || id <= 0) {
    res.status(400).json({ error: { code: 'VALIDATION_ERROR', message: 'id must be a positive integer' } });
    return null;
  }
  return id;
}

function productRouter(db) {
  const router = express.Router();
  router.use(requireAuth); // Every product endpoint is authenticated.

  router.post('/', (req, res) => {
    const details = validateProduct(req.body);
    if (details.length) return res.status(400).json({ error: { code: 'VALIDATION_ERROR', message: 'Invalid product', details } });
    const now = new Date().toISOString();
    try {
      const info = db.prepare(
        'INSERT INTO products (sku, name, description, price, stock, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?)'
      ).run(req.body.sku.trim(), req.body.name.trim(), req.body.description || '', req.body.price, req.body.stock ?? 0, now, now);
      const row = db.prepare('SELECT * FROM products WHERE id = ?').get(info.lastInsertRowid);
      return res.status(201).json(rowToProduct(row));
    } catch (err) {
      if (String(err.message).includes('UNIQUE')) {
        return res.status(409).json({ error: { code: 'CONFLICT', message: `sku '${req.body.sku}' already exists` } });
      }
      throw err;
    }
  });

  router.get('/', (req, res) => {
    const limit = Math.min(Math.max(Number(req.query.limit || 50), 1), 200);
    const offset = Math.max(Number(req.query.offset || 0), 0);
    const rows = db.prepare('SELECT * FROM products ORDER BY id LIMIT ? OFFSET ?').all(limit, offset);
    const total = db.prepare('SELECT COUNT(*) AS c FROM products').get().c;
    return res.json({ items: rows.map(rowToProduct), total, limit, offset });
  });

  // Must be registered before GET /:id, otherwise "search" is parsed as an id.
  router.get('/search', (req, res) => {
    const q = typeof req.query.q === 'string' ? req.query.q.trim() : '';
    if (!q) {
      return res.status(400).json({ error: { code: 'VALIDATION_ERROR', message: 'query parameter q is required' } });
    }
    const limit = Math.min(Math.max(Number(req.query.limit || 50), 1), 200);
    const offset = Math.max(Number(req.query.offset || 0), 0);
    const like = `%${q.replace(/[%_\\]/g, '\\$&')}%`;
    const where = "sku LIKE ? ESCAPE '\\' OR name LIKE ? ESCAPE '\\' OR description LIKE ? ESCAPE '\\'";
    const rows = db.prepare(`SELECT * FROM products WHERE ${where} ORDER BY id LIMIT ? OFFSET ?`)
      .all(like, like, like, limit, offset);
    const total = db.prepare(`SELECT COUNT(*) AS c FROM products WHERE ${where}`).get(like, like, like).c;
    return res.json({ items: rows.map(rowToProduct), total, limit, offset });
  });

  router.get('/:id', (req, res) => {
    const id = parseId(req, res);
    if (id === null) return undefined;
    const row = db.prepare('SELECT * FROM products WHERE id = ?').get(id);
    if (!row) return res.status(404).json({ error: { code: 'NOT_FOUND', message: `product ${id} not found` } });
    return res.json(rowToProduct(row));
  });

  router.put('/:id', (req, res) => {
    const id = parseId(req, res);
    if (id === null) return undefined;
    const details = validateProduct(req.body);
    if (details.length) return res.status(400).json({ error: { code: 'VALIDATION_ERROR', message: 'Invalid product', details } });
    const existing = db.prepare('SELECT * FROM products WHERE id = ?').get(id);
    if (!existing) return res.status(404).json({ error: { code: 'NOT_FOUND', message: `product ${id} not found` } });
    try {
      db.prepare(
        'UPDATE products SET sku = ?, name = ?, description = ?, price = ?, stock = ?, updated_at = ? WHERE id = ?'
      ).run(req.body.sku.trim(), req.body.name.trim(), req.body.description || '', req.body.price, req.body.stock ?? 0, new Date().toISOString(), id);
    } catch (err) {
      if (String(err.message).includes('UNIQUE')) {
        return res.status(409).json({ error: { code: 'CONFLICT', message: `sku '${req.body.sku}' already exists` } });
      }
      throw err;
    }
    return res.json(rowToProduct(db.prepare('SELECT * FROM products WHERE id = ?').get(id)));
  });

  router.delete('/:id', (req, res) => {
    const id = parseId(req, res);
    if (id === null) return undefined;
    const info = db.prepare('DELETE FROM products WHERE id = ?').run(id);
    if (info.changes === 0) return res.status(404).json({ error: { code: 'NOT_FOUND', message: `product ${id} not found` } });
    return res.status(204).send();
  });

  return router;
}

module.exports = { productRouter, validateProduct };
