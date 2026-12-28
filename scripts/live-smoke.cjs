// Runs the exported app against the local API: guest cart, sign in, pickup order, cancel.
// The page server also forwards /api without an Origin, as a phone does, so CORS needs no change.
const { chromium } = require('../../frontend/node_modules/playwright');
const fs = require('node:fs');
const http = require('node:http');
const net = require('node:net');
const path = require('node:path');
const assert = require('node:assert/strict');

const PORT = 8178;
const API = 4000;
const root = path.resolve(__dirname, '../dist');
const types = { '.js': 'text/javascript', '.html': 'text/html', '.css': 'text/css', '.jpg': 'image/jpeg', '.png': 'image/png', '.ttf': 'font/ttf' };
const phoneHeaders = (h) => {
  const { origin: _o, referer: _r, cookie: _c, ...rest } = h;
  return { ...rest, host: 'localhost:' + API };
};
const server = http.createServer((req, res) => {
  if (req.url.startsWith('/api/')) {
    const up = http.request(
      { host: '127.0.0.1', port: API, path: req.url, method: req.method, headers: phoneHeaders(req.headers) },
      (r) => {
        res.writeHead(r.statusCode, r.headers);
        r.pipe(res);
      },
    );
    up.on('error', () => res.writeHead(502).end());
    return void req.pipe(up);
  }
  const wanted = path.resolve(root, '.' + decodeURIComponent(req.url.split('?')[0]));
  const inside = wanted.startsWith(root + path.sep) && fs.existsSync(wanted) && fs.statSync(wanted).isFile();
  const file = inside ? wanted : path.join(root, 'index.html');
  res.setHeader('Content-Type', types[path.extname(file)] ?? 'application/octet-stream');
  fs.createReadStream(file).pipe(res);
});
server.on('upgrade', (req, socket) => {
  const up = net.connect(API, '127.0.0.1', () => {
    const lines = Object.entries(phoneHeaders(req.headers)).map(([k, v]) => `${k}: ${v}`);
    up.write(`GET ${req.url} HTTP/1.1\r\n${lines.join('\r\n')}\r\n\r\n`);
    up.pipe(socket).pipe(up);
  });
  up.on('error', () => socket.destroy());
  socket.on('error', () => up.destroy());
});

(async () => {
  await new Promise((resolve) => server.listen(PORT, 'localhost', resolve));
  const browser = await chromium.launch(process.platform === 'win32' ? { channel: 'msedge' } : {});
  const p = await browser.newPage({ viewport: { width: 390, height: 844 }, hasTouch: true, reducedMotion: 'reduce' });
  p.setDefaultTimeout(12000);
  const errors = [];
  p.on('pageerror', (e) => errors.push(e.message));
  const text = (s) => p.getByText(s, { exact: typeof s === 'string' }).filter({ visible: true }).first();
  const button = (s) => p.getByRole('button', { name: s }).filter({ visible: true }).first();
  const field = (s) => p.getByLabel(s, { exact: true }).filter({ visible: true }).first();
  try {
    await p.goto(`http://localhost:${PORT}/`);
    await text('EN').click();
    await text('Skip').click();
    await text('Pickup').click();
    await text('Demo Pizzeria').click();
    await text('Popular picks').waitFor();
    await text('Pepperoni').click();
    await button(/^Hvidløg/).click();
    await button(/^Add to cart/).click();
    await button(/^View cart/).click();
    await button(/^Checkout/).click();
    await text('Sign in instead').click();
    await field('E-mail').fill('customer@demo.test');
    await field('Password').fill(process.env.RDK_TEST_PASSWORD ?? 'Demo-Restaurant-2026');
    await button('Sign in').click();
    await button(/^Place order/).click();
    await text('Order received').waitFor();
    assert.match(p.url(), /\/tracking\?id=/);
    await button('Cancel order').click();
    await p.getByRole('button', { name: 'Cancel order' }).filter({ visible: true }).last().click();
    await text(/^Cancelled/).waitFor();
    await p.setViewportSize({ width: 320, height: 640 });
    assert(await p.evaluate(() => document.documentElement.scrollWidth <= 320));
    assert.deepEqual(errors, []);
    console.log('PASS');
  } catch (error) {
    console.error((await p.locator('body').innerText()).slice(-600));
    throw error;
  } finally {
    await browser.close();
    server.close();
  }
})().catch((e) => {
  console.error(e.message.slice(0, 450));
  process.exitCode = 1;
});
