// Run with the repository's existing Playwright: node specimen/check.cjs <evidence-directory>
const { chromium } = require('@playwright/test');
const fs = require('node:fs');
const path = require('node:path');
const { pathToFileURL } = require('node:url');
const output = process.argv[2];
if (!output) throw new Error('Supply an evidence directory outside the repository.');
fs.mkdirSync(output, { recursive:true });
const url = pathToFileURL(path.join(__dirname,'index.html')).href;

(async () => {
  const browser = await chromium.launch({ headless:true });
  try {
    const context = await browser.newContext({ viewport:{width:1536,height:1100},locale:'en-US',timezoneId:'UTC',offline:true });
    const page = await context.newPage();
    const errors = [], failedRequests = [], requests = new Set();
    page.on('pageerror', error => errors.push(error.message));
    context.on('request', request => requests.add(request.url()));
    page.on('requestfailed', request => failedRequests.push(request.url()));
    await page.goto(url);
    await page.waitForFunction(() => window.specimenReady);
    const results = [];
    for (const locale of ['en-US','de-DE']) for (const theme of ['dark','light']) for (const viewport of ['desktop','phone','stress','text','text-desktop']) for (const screen of ['overview','channels','payment','samples']) {
      await page.evaluate(settings => {
        for (const [key,value] of Object.entries(settings)) document.getElementById(key).value = value;
        document.getElementById('screen').dispatchEvent(new Event('change'));
      }, {locale,theme,viewport,screen});
      await page.waitForFunction(() => window.specimenReady, {timeout:30000});
      for (const candidate of ['geist','inter','instrument-sans','ibm-plex-sans']) {
        const iframe = page.locator('#' + candidate + ' iframe');
        const frame = await (await iframe.elementHandle()).contentFrame();
        const geometry = await frame.evaluate(() => {
          const doc = document.documentElement;
          const visible = [...document.querySelectorAll('.app *')].filter(element => {
            const box = element.getBoundingClientRect();
            return box.width > 0 && box.height > 0;
          });
          const overflow = visible.filter(element => {
            if (element.getBoundingClientRect().right <= doc.clientWidth + 1) return false;
            return !element.closest('.table-scroll');
          }).map(element => ({tag:element.tagName,text:element.textContent.slice(0,80),right:element.getBoundingClientRect().right}));
          return {
            width:innerWidth,height:innerHeight,scrollWidth:doc.scrollWidth,bodyHeight:document.body.scrollHeight,overflow,
            sans:getComputedStyle(document.querySelector('h2')).fontFamily,
            mono:getComputedStyle(document.querySelector('.page .mono')).fontFamily,
            headingSize:getComputedStyle(document.querySelector('h2')).fontSize,
            faces:[...document.fonts].filter(face => face.status === 'loaded').map(face => ({family:face.family,weight:face.weight,style:face.style})),
          };
        });
        const status = await page.locator('#' + candidate + ' .font-status').innerText();
        const file = `${candidate}-${theme}-${viewport}-${locale}-${screen}.png`;
        await iframe.screenshot({path:path.join(output,file),timeout:30000});
        results.push({candidate,theme,viewport,locale,screen,status,...geometry,screenshot:file});
      }
    }
    await page.goto(url);
    await page.waitForFunction(() => window.specimenReady);
    const keyboard = [];
    for (let index=0;index<8;index++) {
      await page.keyboard.press('Tab');
      keyboard.push(await page.evaluate(() => ({tag:document.activeElement.tagName,id:document.activeElement.id,text:document.activeElement.textContent.slice(0,40),outline:getComputedStyle(document.activeElement).outlineStyle})));
    }
    await page.screenshot({path:path.join(output,'keyboard-focus.png')});
    await page.keyboard.press('Enter');
    if (!page.url().endsWith('#ibm-plex-sans')) errors.push('Keyboard jump link did not reach its candidate.');
    // A fresh directory intentionally omits fonts: fail real local-file loads without CDN routing.
    const missingFontsDirectory = fs.mkdtempSync(path.join(output,'missing-fonts-'));
    const missingFontsPage = path.join(missingFontsDirectory,'index.html');
    fs.copyFileSync(path.join(__dirname,'index.html'),missingFontsPage);
    const blocked = await browser.newContext({offline:true});
    blocked.on('request', request => requests.add(request.url()));
    let failureLabels;
    try {
      const failurePage = await blocked.newPage();
      await failurePage.goto(pathToFileURL(missingFontsPage).href);
      await failurePage.waitForFunction(() => window.specimenReady);
      failureLabels = await failurePage.locator('.font-status').allTextContents();
    } finally {
      await blocked.close();
      fs.unlinkSync(missingFontsPage);
      fs.rmdirSync(missingFontsDirectory);
    }
    const failures = results.filter(result => !result.status.includes(': loaded') || result.faces.length !== 9 || result.overflow.length || result.scrollWidth > result.width+1 || result.bodyHeight > result.height+1);
    if (failureLabels.length !== 4 || failureLabels.some(label => !label.includes('FAILED (fallback shown)'))) errors.push('Font failure mislabeled.');
    if (keyboard.some(item => item.outline !== 'solid')) errors.push('Missing keyboard focus outline.');
    const networkRequests = [...requests].filter(request => new URL(request).protocol !== 'file:');
    if (networkRequests.length) errors.push('Unexpected network request.');
    fs.writeFileSync(path.join(output,'report.json'),JSON.stringify({browser:browser.version(),offline:true,results,errors,failedRequests,networkRequests,requests:[...requests],keyboard,failureLabels},null,2));
    console.log(JSON.stringify({cells:results.length,failures,errors,failedRequests,networkRequests,failureLabels},null,2));
    if (failures.length || errors.length || failedRequests.length) process.exitCode = 1;
  } finally {
    await browser.close();
  }
})().catch(error => { console.error(error); process.exitCode = 1; });
