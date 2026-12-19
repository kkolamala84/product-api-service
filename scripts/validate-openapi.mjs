import SwaggerParser from '@apidevtools/swagger-parser';
const file = process.argv[2] || 'openapi.json';
const api = await SwaggerParser.validate(file);
const ops = [];
for (const [path, item] of Object.entries(api.paths)) {
  for (const method of ['get', 'post', 'put', 'patch', 'delete']) {
    if (item[method]) ops.push(`${method.toUpperCase()} ${path} (${item[method].operationId || 'NO operationId'})`);
  }
}
const missing = ops.filter((o) => o.includes('NO operationId'));
if (missing.length) { console.error('Every operation needs an operationId (the generator keys off it):\n' + missing.join('\n')); process.exit(1); }
console.log(`OpenAPI valid: ${api.info.title} v${api.info.version}, ${ops.length} operations`);
ops.forEach((o) => console.log('  ' + o));
