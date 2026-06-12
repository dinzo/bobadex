/* Bobadex v1.1 tour: rename + photos + map. Run: node tour2.js */
const path = require('path');
const fs = require('fs');
const puppeteer = require(path.join(process.env.TEMP, 'boba-shots', 'node_modules', 'puppeteer-core'));

const URL = 'http://localhost:4173/';
const OUT = path.join(__dirname, 'screens');
const KEY = 'bobadex-v1';
const seed = JSON.parse(fs.readFileSync(path.join(__dirname, 'seed.json'), 'utf8').replace(/^﻿/, ''));
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

(async () => {
  fs.mkdirSync(OUT, { recursive: true });
  const browser = await puppeteer.launch({
    executablePath: 'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe',
    headless: 'new',
    args: ['--hide-scrollbars', '--force-device-scale-factor=2'],
  });
  const context = browser.defaultBrowserContext();
  await context.overridePermissions('http://localhost:4173', ['geolocation']);

  const page = await browser.newPage();
  await page.setViewport({ width: 390, height: 844, deviceScaleFactor: 2, isMobile: true, hasTouch: true });
  await page.setGeolocation({ latitude: 37.7256, longitude: -122.4500 }); // ~Daly City
  const errors = [];
  page.on('pageerror', (e) => errors.push('PAGE ERROR: ' + e.message));
  page.on('console', (m) => { if (m.type() === 'error') errors.push('CONSOLE: ' + m.text()); });
  await page.emulateMediaFeatures([{ name: 'prefers-color-scheme', value: 'light' }]);

  const shot = async (name) => {
    await page.evaluate(() => document.fonts.ready);
    await sleep(450);
    await page.screenshot({ path: path.join(OUT, name + '.png') });
    console.log('shot:', name);
  };

  await page.goto(URL, { waitUntil: 'networkidle0' });
  await page.evaluate((s, k) => { localStorage.clear(); localStorage.setItem(k, JSON.stringify(s)); }, seed, KEY);
  await page.reload({ waitUntil: 'networkidle0' });

  /* ---- rename checks ---- */
  const title = await page.title();
  const h1 = await page.$eval('.home-header h1', (el) => el.textContent.trim());
  console.log(`title: "${title}" | h1: "${h1}"`);
  await shot('20-home-bobadex');

  /* ---- photo flow: attach to an existing sip via edit ---- */
  await page.goto(URL + '#/edit/c1', { waitUntil: 'networkidle0' });
  await page.waitForSelector('#pick-photo');
  const fileInput = await page.$('#f-photo');
  await fileInput.uploadFile(path.join(__dirname, '..', 'icons', 'icon-1024.png'));
  await page.waitForSelector('.photo-preview img');
  await page.evaluate(() => { document.querySelector('.view').scrollTop = 99999; });
  await shot('21-photo-attached');
  await page.click('#save-sip');
  await sleep(900);

  const photoState = await page.evaluate(async (k) => {
    const s = JSON.parse(localStorage.getItem(k));
    const blob = await window.__boba.photoDB.get('c1');
    return { flag: s.checkins.find((c) => c.id === 'c1').photo, size: blob ? blob.size : 0, type: blob ? blob.type : null };
  }, KEY);
  console.log('photo saved:', JSON.stringify(photoState));

  /* thumbnail on the shop page + viewer */
  await page.waitForSelector('.photo-thumb img');
  await sleep(300);
  await shot('22-shop-with-photo');
  await page.click('.goto-card .photo-thumb');
  await sleep(500);
  await shot('23-photo-viewer');
  const viewerImg = await page.$eval('#dlg .dlg-photo img', (el) => el.src.startsWith('blob:'));
  console.log('viewer shows blob image:', viewerImg);
  await page.click('#dlg [data-close]');
  await sleep(300);

  /* "same again" must NOT carry the photo over */
  await page.click('.goto-card .again-btn');
  await page.waitForSelector('#photo-zone');
  const samePhoto = await page.$eval('#photo-zone', (el) => el.querySelector('.photo-preview') ? 'copied!' : 'fresh');
  console.log('same-again photo zone:', samePhoto, '(expect fresh)');
  await page.evaluate(() => history.back());
  await sleep(500);

  /* backup includes the photo */
  const backup = await page.evaluate(async () => {
    const b = await window.__boba.buildBackup();
    const j = JSON.parse(b);
    return { hasPhotos: !!j.photos && !!j.photos.c1, prefix: (j.photos?.c1 || '').slice(0, 22) };
  });
  console.log('backup:', JSON.stringify(backup));

  /* ---- map view ---- */
  await page.goto(URL + '#/map', { waitUntil: 'networkidle0' });
  await page.waitForSelector('.boba-pin', { timeout: 15000 });
  await sleep(2500); // let tiles arrive
  await shot('24-map');

  await page.click('#find-me');
  await sleep(2000);
  const distances = await page.$$eval('#map-shop-list .shop-card', (els) =>
    els.map((el) => ({
      name: el.querySelector('.name .txt').textContent,
      dist: el.querySelector('.count.dist b')?.textContent || null,
    })));
  console.log('shops by distance:', JSON.stringify(distances));
  await shot('25-map-located');

  /* pin popup */
  await page.evaluate(() => { document.querySelectorAll('.boba-pin')[0]?.click(); });
  await sleep(700);
  await shot('26-map-popup');

  /* ---- new tab bar + settings as tab ---- */
  await page.goto(URL + '#/settings', { waitUntil: 'networkidle0' });
  await sleep(400);
  await shot('27-settings-tab');
  const tabCount = await page.$$eval('#tabbar .tab', (els) => els.length);
  const tabbarVisible = await page.$eval('#tabbar', (el) => !el.classList.contains('hidden'));
  console.log(`tabs: ${tabCount}, tabbar visible on settings: ${tabbarVisible}`);

  /* dark map */
  await page.emulateMediaFeatures([{ name: 'prefers-color-scheme', value: 'dark' }]);
  await page.goto(URL + '#/map', { waitUntil: 'networkidle0' });
  await page.waitForSelector('.boba-pin', { timeout: 15000 });
  await sleep(2500);
  await shot('28-map-dark');

  console.log(errors.length ? 'ERRORS:\n' + errors.join('\n') : 'NO PAGE ERRORS ✓');
  await browser.close();
})().catch((e) => { console.error('TOUR FAILED:', e); process.exit(1); });
