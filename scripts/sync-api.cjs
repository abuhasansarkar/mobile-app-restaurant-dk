// Use the same versioned OpenAPI artifact as the web client. No runtime dependency on Next.
const fs = require('node:fs');
const path = require('node:path');
const from = path.resolve(__dirname, '../../frontend/src/lib/api/schema.d.ts');
const target = path.resolve(__dirname, '../src/api/schema.d.ts');
const source = fs.readFileSync(from, 'utf8');
if (!source.includes('/api/v1/mobile/auth/refresh')) throw Error('Sync the web API contract first');
fs.mkdirSync(path.dirname(target), { recursive: true });
fs.writeFileSync(target, source);
