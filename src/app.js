const express = require('express');
const helmet = require('helmet');
const swaggerUi = require('swagger-ui-express');
const config = require('./config');
const { openDatabase } = require('./db');
const { signIn } = require('./auth');
const { productRouter } = require('./products');
const openapi = require('./openapi');

function createApp(databasePath = config.databasePath) {
  const db = openDatabase(databasePath);
  const app = express();
  app.use(helmet());
  app.use(express.json({ limit: '1mb' }));
  // Permissive CORS so the GitHub Pages Swagger UI can "Try it out" against a
  // deployed instance. Tighten to known origins before any real deployment.
  app.use((req, res, next) => {
    res.set('Access-Control-Allow-Origin', '*');
    res.set('Access-Control-Allow-Headers', 'Authorization, Content-Type');
    res.set('Access-Control-Allow-Methods', 'GET, POST, PUT, DELETE, OPTIONS');
    if (req.method === 'OPTIONS') return res.sendStatus(204);
    return next();
  });

  app.get('/health', (req, res) => res.json({ status: 'ok' }));
  app.get('/openapi.json', (req, res) => res.json(openapi));
  app.use('/docs', swaggerUi.serve, swaggerUi.setup(openapi));
  app.post('/api/auth/signin', signIn);
  app.use('/api/products', productRouter(db));

  app.use((req, res) => res.status(404).json({ error: { code: 'NOT_FOUND', message: `${req.method} ${req.path} not found` } }));
  // eslint-disable-next-line no-unused-vars
  app.use((err, req, res, next) => {
    if (err.type === 'entity.parse.failed') {
      return res.status(400).json({ error: { code: 'VALIDATION_ERROR', message: 'Request body is not valid JSON' } });
    }
    console.error(err);
    return res.status(500).json({ error: { code: 'INTERNAL_ERROR', message: 'Internal server error' } });
  });
  app.locals.db = db;
  return app;
}

module.exports = { createApp };
