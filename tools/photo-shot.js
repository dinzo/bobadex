/* Targeted shots of the photo card: empty state + preview state. */
const path = require('path');
const fs = require('fs');
const puppeteer = require(path.join(process.env.TEMP, 'boba-shots', 'node_modules', 'puppeteer-core'));
const URL = 'http://localhost:4173/';
const OUT = path.join(__dirname, 'screens');
const seed = JSON.parse(fs.readFileSync(path.join(__dirname, 'seed.json'), 'utf8').replace(/^﻿/, ''));
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

(async () => {
  const browser = await puppeteer.launch({
    executablePath: 'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe',
    headless: 'new',
    args: ['--hide-scrollbars', '--force-device-scale-factor=2'],
  });
  const page = await browser.newPage();
  await page.setViewport({ width: 390, height: 844, deviceScaleFactor: 2, isMobile: true, hasTouch: true });
  await page.emulateMediaFeatures([{ name: 'prefers-color-scheme', value: 'light' }]);
  await page.goto(URL, { waitUntil: 'networkidle0' });
  await page.evaluate((s) => { localStorage.clear(); localStorage.setItem('bobadex-v1', JSON.stringify(s)); }, seed);
  await page.goto(URL + '#/new', { waitUntil: 'networkidle0' });
  await page.reload({ waitUntil: 'networkidle0' });
  await page.waitForSelector('#pick-photo');
  await sleep(600); // let any transition ghosts clear

  const scrollToPhoto = () => page.evaluate(() => {
    const views = document.querySelectorAll('.view');
    const v = views[views.length - 1];
    document.querySelector('#card-photo').scrollIntoView({ block: 'center' });
    return v.scrollTop;
  });

  await scrollToPhoto();
  await page.evaluate(() => document.fonts.ready);
  await sleep(400);
  await page.screenshot({ path: path.join(OUT, '29-photo-empty.png') });

  const input = await page.$('#f-photo');
  await input.uploadFile(path.join(__dirname, 'screens', '09-shop-detail.png'));
  await page.waitForSelector('.photo-preview img');
  await scrollToPhoto();
  await sleep(400);
  await page.screenshot({ path: path.join(OUT, '30-photo-preview.png') });
  console.log('done');
  await browser.close();
})().catch((e) => { console.error(e); process.exit(1); });
