/* Production smoke test against the live GitHub Pages deploy. */
const path = require('path');
const puppeteer = require(path.join(process.env.TEMP, 'boba-shots', 'node_modules', 'puppeteer-core'));
const URL = 'https://dinzo.github.io/bobadex/';
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

(async () => {
  const browser = await puppeteer.launch({
    executablePath: 'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe',
    headless: 'new',
    args: ['--hide-scrollbars', '--force-device-scale-factor=2'],
  });
  const page = await browser.newPage();
  await page.setViewport({ width: 390, height: 844, deviceScaleFactor: 2, isMobile: true, hasTouch: true });
  const errors = [];
  page.on('pageerror', (e) => errors.push('PAGE ERROR: ' + e.message));
  page.on('console', (m) => { if (m.type() === 'error') errors.push('CONSOLE: ' + m.text()); });
  page.on('requestfailed', (r) => errors.push('REQ FAILED: ' + r.url()));

  await page.goto(URL, { waitUntil: 'networkidle0' });
  console.log('title:', await page.title());
  console.log('h1:', await page.$eval('h1', (el) => el.textContent.trim()));

  // service worker should register and precache the app shell
  await sleep(4000);
  const sw = await page.evaluate(async () => {
    const reg = await navigator.serviceWorker.getRegistration();
    const keys = await caches.keys();
    const cache = keys.length ? await caches.open(keys[0]) : null;
    const cachedCount = cache ? (await cache.keys()).length : 0;
    return { scope: reg?.scope || null, active: !!reg?.active, caches: keys, cachedCount };
  });
  console.log('service worker:', JSON.stringify(sw));

  // manifest reachable + correct
  const manifest = await page.evaluate(async () => {
    const r = await fetch('manifest.webmanifest');
    const j = await r.json();
    return { ok: r.ok, name: j.name, display: j.display, icons: j.icons.length };
  });
  console.log('manifest:', JSON.stringify(manifest));

  // fonts actually loaded (not fallbacks)
  const fonts = await page.evaluate(() => ({
    baloo: document.fonts.check('700 20px "Baloo 2"'),
    nunito: document.fonts.check('700 16px Nunito'),
  }));
  console.log('fonts loaded:', JSON.stringify(fonts));

  // quick real interaction: open the form, check map assets load on map tab
  await page.click('a[href="#/new"].btn, #tabbar .fab');
  await page.waitForSelector('#cup-live');
  console.log('form opens: true');
  await page.goto(URL + '#/map', { waitUntil: 'networkidle0' });
  await sleep(3000);
  const leaflet = await page.evaluate(() => !!window.L);
  console.log('leaflet loads on map tab:', leaflet);

  console.log(errors.length ? 'ERRORS:\n' + errors.join('\n') : 'NO ERRORS ON PROD ✓');
  await browser.close();
})().catch((e) => { console.error('PROD CHECK FAILED:', e); process.exit(1); });
