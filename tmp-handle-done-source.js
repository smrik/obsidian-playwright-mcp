const { chromium } = require('playwright');
(async () => {
  const browser = await chromium.connectOverCDP('http://127.0.0.1:8316');
  const page = browser.contexts()[0].pages()[0];
  const code = await page.evaluate(() => app.plugins.plugins['obsidian-incremental-reader']?.activeSessionManager?.handleDoneAction?.toString() || '');
  console.log(code.slice(0, 1600));
  await browser.close();
})();
