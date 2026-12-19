/** Builds the static Swagger site published to GitHub Pages (dist-pages/). */
import { mkdirSync, writeFileSync, copyFileSync } from 'node:fs';
import { createRequire } from 'node:module';
const require = createRequire(import.meta.url);
const spec = structuredClone(require('../src/openapi.js'));
// Point "Try it out" at the deployed service when SERVICE_URL is known.
if (process.env.SERVICE_URL) spec.servers = [{ url: process.env.SERVICE_URL, description: 'Deployed service' }];
mkdirSync(new URL('../dist-pages', import.meta.url), { recursive: true });
writeFileSync(new URL('../dist-pages/openapi.json', import.meta.url), JSON.stringify(spec, null, 2) + '\n');
writeFileSync(new URL('../dist-pages/.nojekyll', import.meta.url), '');
writeFileSync(new URL('../dist-pages/index.html', import.meta.url), `<!doctype html>
<html lang="en"><head><meta charset="utf-8"><title>${spec.info.title} - Swagger UI</title>
<link rel="stylesheet" href="https://unpkg.com/swagger-ui-dist@5/swagger-ui.css"></head>
<body><div id="swagger-ui"></div>
<script src="https://unpkg.com/swagger-ui-dist@5/swagger-ui-bundle.js"></script>
<script>window.ui = SwaggerUIBundle({ url: 'openapi.json', dom_id: '#swagger-ui', persistAuthorization: true });</script>
</body></html>\n`);
console.log('built dist-pages/ (index.html + openapi.json)');
