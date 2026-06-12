/* One targeted shot of the customize card with the slider. */
const path = require('path');
const puppeteer = require(path.join(process.env.TEMP, 'boba-shots', 'node_modules', 'puppeteer-core'));
const URL = 'http://localhost:4173/';
const OUT = path.join(__dirname, 'screens');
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
  await page.goto(URL + '#/new', { waitUntil: 'networkidle0' });
  await page.waitForSelector('#f-sweet');
  await page.$eval('#f-sweet', (el) => { el.value = 75; el.dispatchEvent(new Event('input', { bubbles: true })); });
  await page.click('[data-topping="Boba"]');
  await page.click('[data-topping="Cheese foam"]');
  await page.click('[data-ice="Extra ice"]');
  await page.evaluate(() => document.fonts.ready);
  await page.evaluate(() => { document.querySelector('#card-custom').scrollIntoView({ block: 'center' }); });
  await sleep(600);
  await page.screenshot({ path: path.join(OUT, 'fix-03-slider.png') });
  console.log('done');
  await browser.close();
})().catch((e) => { console.error(e); process.exit(1); });
