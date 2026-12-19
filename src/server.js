const config = require('./config');
const { createApp } = require('./app');

const app = createApp();
app.listen(config.port, () => {
  console.log(`product-api-service listening on http://localhost:${config.port}`);
  console.log(`Swagger UI:  http://localhost:${config.port}/docs`);
  console.log(`OpenAPI:     http://localhost:${config.port}/openapi.json`);
});
