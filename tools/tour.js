/* Headless tour of Boba Diary: takes screenshots of every screen and
   exercises the real add-a-sip flow end to end. Run from tools/:
     node tour.js
   Requires puppeteer-core installed in %TEMP%\boba-shots (see session notes). */
const path = require('path');
const fs = require('fs');

const puppeteer = require(path.join(process.env.TEMP, 'boba-shots', 'node_modules', 'puppeteer-core'));

const URL = 'http://localhost:4173/';
const OUT = path.join(__dirname, 'screens');
const CHROME = 'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe';

const SEED = {
  version: 1,
  name: 'Mia',
  customToppings: [],
  hintDismissed: true,
  shops: [
    { id: 's1', name: 'Boba Guys', area: 'Mission, SF', note: 'their 30% sweet = a normal 50%', createdAt: '2026-03-01T10:00:00Z' },
    { id: 's2', name: 'Sunright Tea Studio', area: 'Daly City', note: '', createdAt: '2026-04-01T10:00:00Z' },
    { id: 's3', name: 'Tpumps', area: 'San Mateo', note: 'cash only!! bring $', createdAt: '2026-05-01T10:00:00Z' },
    { id: 's4', name: 'Urban Ritual', area: 'SoMa, SF', note: '', createdAt: '2026-05-20T10:00:00Z' },
  ],
  checkins: [
    { id: 'c1', shopId: 's1', drink: 'Strawberry Matcha Latte', size: 'Large', sweetness: 30, ice: 'Less ice', toppings: ['Boba'], rating: 'loved', notes: 'THE one. always get this', date: '2026-06-10', createdAt: '2026-06-10T15:00:00Z' },
    { id: 'c2', shopId: 's1', drink: 'Hong Kong Milk Tea', size: null, sweetness: 50, ice: 'Regular ice', toppings: ['Grass jelly'], rating: 'okay', notes: '', date: '2026-05-22', createdAt: '2026-05-22T15:00:00Z' },
    { id: 'c3', shopId: 's2', drink: 'Taro Milk Tea', size: 'Medium', sweetness: 75, ice: 'Less ice', toppings: ['Taro balls', 'Pudding'], rating: 'loved', notes: 'so creamy 😭', date: '2026-06-07', createdAt: '2026-06-07T15:00:00Z' },
    { id: 'c4', shopId: 's2', drink: 'Wintermelon Oolong', size: null, sweetness: 25, ice: 'No ice', toppings: [], rating: 'nope', notes: 'tasted like sad water', date: '2026-05-30', createdAt: '2026-05-30T15:00:00Z' },
    { id: 'c5', shopId: 's3', drink: 'Mango Green Tea', size: 'Large', sweetness: 100, ice: 'Extra ice', toppings: ['Crystal boba'], rating: 'loved', notes: '', date: '2026-05-17', createdAt: '2026-05-17T15:00:00Z' },
    { id: 'c6', shopId: 's4', drink: 'Brown Sugar Boba Milk', size: null, sweetness: 50, ice: 'Less ice', toppings: ['Boba', 'Cheese foam'], rating: 'okay', notes: 'pretty but heavy', date: '2026-04-22', createdAt: '2026-04-22T15:00:00Z' },
    { id: 'c7', shopId: 's1', drink: 'Jasmine Milk Tea', size: null, sweetness: 50, ice: 'Regular ice', toppings: ['Boba'], rating: 'okay', notes: '', date: '2026-03-15', createdAt: '2026-03-15T15:00:00Z' },
  ],
};

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

(async () => {
  fs.mkdirSync(OUT, { recursive: true });
  const browser = await puppeteer.launch({
    executablePath: CHROME,
    headless: 'new',
    args: ['--hide-scrollbars', '--force-device-scale-factor=2'],
  });
  const page = await browser.newPage();
  await page.setViewport({ width: 390, height: 844, deviceScaleFactor: 2, isMobile: true, hasTouch: true });

  const errors = [];
  page.on('pageerror', (e) => errors.push('PAGE ERROR: ' + e.message));
  page.on('console', (m) => { if (m.type() === 'error') errors.push('CONSOLE: ' + m.text()); });

  const shot = async (name) => {
    await page.evaluate(() => document.fonts.ready);
    await sleep(450);
    await page.screenshot({ path: path.join(OUT, name + '.png') });
    console.log('shot:', name);
  };
  const scheme = (v) => page.emulateMediaFeatures([{ name: 'prefers-color-scheme', value: v }]);
  const scrollView = (y) => page.evaluate((yy) => { document.querySelector('.view').scrollTop = yy; }, y);

  await scheme('light');
  await page.goto(URL, { waitUntil: 'networkidle0' });
  await page.evaluate(() => localStorage.clear());
  await page.reload({ waitUntil: 'networkidle0' });

  /* ---- 1. empty home, light & dark ---- */
  await shot('01-home-empty');
  await scheme('dark');
  await sleep(150);
  await shot('02-home-empty-dark');
  await scheme('light');
  await sleep(150);

  /* ---- 2. real add-a-sip flow (functional test) ---- */
  await page.click('a[href="#/new"].btn');
  await page.waitForSelector('#f-shop-search');
  await shot('03-form-blank');

  await page.type('#f-shop-search', 'Boba Guys', { delay: 10 });
  await sleep(200);
  await shot('04-shop-add');
  await page.click('.shop-result.add-new');
  await page.waitForSelector('#f-new-area');
  await page.type('#f-new-area', 'Mission, SF', { delay: 10 });

  await page.type('#f-drink', 'Strawberry Matcha Latte', { delay: 10 });
  await page.click('[data-size="Large"]');

  await page.$eval('#f-sweet', (el) => {
    el.value = 25;
    el.dispatchEvent(new Event('input', { bubbles: true }));
  });
  await page.click('[data-ice="Less ice"]');
  await page.click('[data-topping="Boba"]');
  await page.click('[data-topping="Pudding"]');
  await scrollView(360);
  await shot('05-form-cup');

  await page.click('.rating-opt[data-rating="loved"]');
  await page.type('#f-notes', 'matcha + strawberry = genius', { delay: 5 });
  await scrollView(99999);
  await shot('06-form-bottom');

  await page.click('#save-sip');
  await sleep(900);
  await shot('07-shop-after-save');

  const saved = await page.evaluate(() => {
    const s = JSON.parse(localStorage.getItem('boba-diary-v1'));
    return { shops: s.shops.length, checkins: s.checkins.length, c: s.checkins[0] };
  });
  console.log('SAVED:', JSON.stringify(saved));

  /* ---- 3. seeded tour ---- */
  await page.evaluate((seed) => localStorage.setItem('boba-diary-v1', JSON.stringify(seed)), SEED);
  await page.goto(URL + '#/shops', { waitUntil: 'networkidle0' });
  await page.reload({ waitUntil: 'networkidle0' });
  await page.waitForSelector('.shop-card');
  await shot('08-home-list');

  await page.click('.shop-card'); // most recent shop first
  await page.waitForSelector('.goto-card');
  await shot('09-shop-detail');

  /* same again → prefilled form */
  await page.click('.goto-card .again-btn');
  await page.waitForSelector('#cup-live');
  await shot('10-same-again');
  await page.evaluate(() => history.back());
  await sleep(500);
  await page.evaluate(() => history.back());
  await sleep(500);

  await page.click('a[href="#/diary"]');
  await page.waitForSelector('.stats-strip');
  await shot('11-diary');
  await scheme('dark');
  await sleep(200);
  await shot('12-diary-dark');
  await scheme('light');
  await sleep(200);

  await page.goto(URL + '#/settings', { waitUntil: 'networkidle0' });
  await page.waitForSelector('.settings-row');
  await shot('13-settings');

  /* dialog */
  await page.goto(URL + '#/shop/s1', { waitUntil: 'networkidle0' });
  await page.click('[data-action="edit-shop"]');
  await sleep(300);
  await shot('14-edit-shop-dialog');

  /* search check */
  await page.goto(URL + '#/diary', { waitUntil: 'networkidle0' });
  await page.type('#diary-search', 'taro', { delay: 10 });
  await sleep(250);
  const found = await page.$$eval('#diary-list .sip-card', (els) => els.length);
  console.log('SEARCH "taro" results:', found);

  console.log(errors.length ? 'ERRORS:\n' + errors.join('\n') : 'NO PAGE ERRORS ✓');
  await browser.close();
})().catch((e) => { console.error('TOUR FAILED:', e); process.exit(1); });
