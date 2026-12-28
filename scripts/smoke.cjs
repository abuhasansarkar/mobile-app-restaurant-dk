const { chromium } = require('../../frontend/node_modules/playwright');
const fs = require('node:fs'),
  path = require('node:path'),
  assert = require('node:assert/strict');
(async () => {
  const browser = await chromium.launch(process.platform === 'win32' ? { channel: 'msedge' } : {});
  const p = await browser.newPage({
    viewport: { width: 390, height: 844 },
    hasTouch: true,
    reducedMotion: 'reduce',
  });
  const errors = [];
  p.on('pageerror', (e) => {
    console.error(e.message);
    errors.push(e.message);
  });
  p.on('console', (m) => {
    if (m.type() === 'error') console.error(m.text().slice(0, 240));
  });
  p.setDefaultTimeout(5000);
  await p.route('**/*', (r) => {
    const name = decodeURIComponent(new URL(r.request().url()).pathname);
    const file = path.resolve('dist', '.' + name);
    if (!file.startsWith(path.resolve('dist') + path.sep) || !fs.existsSync(file) || !fs.statSync(file).isFile())
      return r.fulfill({ path: 'dist/index.html' });
    return r.fulfill({ path: file });
  });
  fs.mkdirSync('design/screens', { recursive: true });
  const txt = (s) =>
    p
      .getByText(s, { exact: typeof s === 'string' })
      .filter({ visible: true })
      .first();
  const click = async (s) => {
    await txt(s).click();
    await p.waitForTimeout(150);
  };
  async function shot(n) {
    await p.waitForFunction(() => document.body.innerText.trim().length > 12);
    await p.waitForTimeout(450);
    await p.evaluate(() => document.fonts.ready);
    assert(await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
    await p.screenshot({ path: 'design/screens/' + n + '.png' });
    console.log(n);
  }
  try {
    await p.goto('http://localhost:8178/');
    await txt('Forno Vesterbro').waitFor();
    await shot('01-home');
    await click('Forno Vesterbro');
    await shot('02-menu');
    await click('Pizza Diavola');
    await shot('03-item');
    await click(/Læg i kurv/);
    await click(/Se kurv/);
    await shot('04-cart');
    await click(/Gå til kassen/);
    await shot('05-checkout');
    await click(/Bestil i demo/);
    await shot('06-order');
    await click('Åbn buddemo');
    await click('Gå til vagt');
    await click('Start vagt');
    await shot('07-driver');
    await txt('Se opgave').first().click();
    await click('Acceptér opgave');
    await click('Mad afhentet');
    await shot('08-cash');
    await txt('#1043').waitFor();
    await click('Kunne ikke levere');
    await shot('12-failure');
    await click('Fortryd');
    await p.getByLabel('Modtaget i kr.').last().fill('150');
    await click('Bekræft levering');
    await shot('09-history');
    await click('Se kundeordrer');
    await txt('Leveret').waitFor();
    await shot('13-orders');
    await click('Konto');
    await shot('10-account');
    await click(/Sprog/);
    await click('Search');
    await shot('11-search');
    for (const width of [320, 430]) {
      await p.setViewportSize({ width, height: 760 });
      await click('Home');
      await shot('home-' + width);
      await click('Search');
    }
    await p.setViewportSize({ width: 390, height: 844 });
    await p.goto('http://localhost:8178/');
    await txt('Forno Vesterbro').waitFor();
    await click('Vesterbrogade 24');
    await shot('14-address');
    await click('Brug adressen');
    await p.getByLabel('Gem favorit', { exact: true }).first().click();
    await p.getByLabel('Favoritter', { exact: true }).first().click();
    await txt('Favoritter').waitFor();
    await txt('Forno Vesterbro').waitFor();
    await shot('15-favourites');
    await click('Forno Vesterbro');
    await click('Margherita');
    await click(/Læg i kurv/);
    await click(/Se kurv/);
    await click('Tilføj fra et andet sted');
    await click('Bro Burger');
    await click('Bro Classic');
    await click(/Læg i kurv/);
    await click(/Se kurv/);
    await shot('16-multiple');
    await p.getByLabel('Rabatkode').last().fill('DEMO10');
    await click('Brug kode');
    await click(/Gå til kassen/);
    await click('Kort · Demo');
    await click(/Fortsæt.*199,60/);
    await txt('Simulér betaling').first().click();
    await shot('17-payment');
    await click('Fortsæt senere');
    await click('#1043');
    await click('Fortsæt betaling');
    assert.equal(await p.getByText('Simulér betaling', { exact: true }).filter({ visible: true }).count(), 1);
    await click('Simulér betaling');
    await click('Følg ordre');
    await txt('Demoordre').waitFor();
    await click('Hjælp og anmeldelse');
    await shot('18-support');
    await click('Rapportér et problem');
    await p.getByLabel('Din besked').last().fill('Demo');
    await click('Gem i demo');
    await p.goto('http://localhost:8178/account');
    await click('Log ind i demo');
    await shot('19-signin');
    await click('Fortsæt som Sofie');
    await shot('20-otp');
    await p
      .getByLabel(/Demokode/)
      .last()
      .fill('123456');
    await click('Bekræft');
    await txt('Sofie Jensen').waitFor();
    await click('Hjem');
    await click('Afhentning');
    await click('Forno Vesterbro');
    await click('Pizza Diavola');
    await click(/Læg i kurv/);
    await click(/Se kurv/);
    await click(/Gå til kassen/);
    await click(/Bestil i demo/);
    await click('Demo · Tilberedes');
    await click('Demo · Klar til afhentning');
    await shot('21-pickup');
    await click('Demo · Afhentet');
    await p.goto('http://localhost:8178/driver-shift');
    await txt('Start vagt').waitFor();
    await shot('22-shift');
    await click('Start vagt');
    await click('Se opgave');
    await click('Acceptér opgave');
    await click('Mad afhentet');
    await click('Kunne ikke levere');
    await click('Intet svar');
    await click('Bekræft fejl');
    await txt('Intet svar').waitFor();
    assert.deepEqual(errors, []);
  } catch (e) {
    console.error((await p.locator('body').innerText()).slice(-700), e.message);
    await p.screenshot({ path: '.expo/failed.png' });
    process.exitCode = 1;
  } finally {
    await browser.close();
  }
})();
