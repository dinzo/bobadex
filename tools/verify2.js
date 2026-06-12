/* Round 2: verify fixes + edit/delete flows. Run: node verify2.js */
const path = require('path');
const puppeteer = require(path.join(process.env.TEMP, 'boba-shots', 'node_modules', 'puppeteer-core'));
const { SEED } = { SEED: null };
const fs = require('fs');

const URL = 'http://localhost:4173/';
const OUT = path.join(__dirname, 'screens');
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

const seed = JSON.parse(fs.readFileSync(path.join(__dirname, 'seed.json'), 'utf8'));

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
  await page.emulateMediaFeatures([{ name: 'prefers-color-scheme', value: 'light' }]);

  await page.goto(URL, { waitUntil: 'networkidle0' });
  await page.evaluate((s) => localStorage.setItem('boba-diary-v1', JSON.stringify(s)), seed);

  /* 1. goto-card button contrast */
  await page.goto(URL + '#/shop/s1', { waitUntil: 'networkidle0' });
  await page.reload({ waitUntil: 'networkidle0' });
  await page.evaluate(() => document.fonts.ready);
  await sleep(400);
  await page.screenshot({ path: path.join(OUT, 'fix-01-goto-card.png') });

  /* 2. dialog left open + navigate away → should close; search should work */
  await page.click('[data-action="edit-shop"]');
  await sleep(250);
  const dlgOpenBefore = await page.evaluate(() => document.querySelector('#dlg').open);
  await page.goto(URL + '#/diary', { waitUntil: 'networkidle0' });
  await sleep(400);
  const dlgOpenAfter = await page.evaluate(() => document.querySelector('#dlg').open);
  await page.type('#diary-search', 'taro', { delay: 15 });
  await sleep(250);
  const taroCount = await page.$$eval('#diary-list .sip-card', (els) => els.length);
  console.log(`dialog open before nav: ${dlgOpenBefore}, after: ${dlgOpenAfter}, search "taro": ${taroCount} result(s)`);

  /* 3. edit an existing sip: change rating, save */
  await page.goto(URL + '#/edit/c2', { waitUntil: 'networkidle0' });
  await page.waitForSelector('.rating-opt[data-rating="loved"]');
  await page.click('.rating-opt[data-rating="loved"]');
  await page.click('#save-sip');
  await sleep(800);
  const edited = await page.evaluate(() => {
    const s = JSON.parse(localStorage.getItem('boba-diary-v1'));
    return s.checkins.find((c) => c.id === 'c2').rating;
  });
  console.log('c2 rating after edit:', edited, '(expect loved)');

  /* 4. delete a sip via edit page */
  await page.goto(URL + '#/edit/c7', { waitUntil: 'networkidle0' });
  await page.waitForSelector('#delete-sip');
  await page.click('#delete-sip');
  await sleep(350);
  await page.screenshot({ path: path.join(OUT, 'fix-02-confirm-dialog.png') });
  await page.click('#dlg [data-value="yes"]');
  await sleep(500);
  const afterDelete = await page.evaluate(() => JSON.parse(localStorage.getItem('boba-diary-v1')).checkins.length);
  console.log('checkins after deleting c7:', afterDelete, '(expect 6)');

  /* 5. delete a shop → cascade */
  await page.goto(URL + '#/shop/s4', { waitUntil: 'networkidle0' });
  await page.click('[data-action="edit-shop"]');
  await sleep(250);
  await page.click('#dlg [data-value="delete"]');
  await sleep(300);
  await page.click('#dlg [data-value="yes"]');
  await sleep(600);
  const cascade = await page.evaluate(() => {
    const s = JSON.parse(localStorage.getItem('boba-diary-v1'));
    return { shops: s.shops.length, orphans: s.checkins.filter((c) => c.shopId === 's4').length, hash: location.hash };
  });
  console.log('after shop delete:', JSON.stringify(cascade), '(expect shops 3, orphans 0, hash #/shops)');

  console.log(errors.length ? 'ERRORS:\n' + errors.join('\n') : 'NO PAGE ERRORS ✓');
  await browser.close();
})().catch((e) => { console.error('VERIFY FAILED:', e); process.exit(1); });
