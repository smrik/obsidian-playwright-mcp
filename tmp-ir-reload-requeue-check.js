const { chromium } = require('playwright');
(async () => {
  const browser = await chromium.connectOverCDP('http://127.0.0.1:8316');
  const page = browser.contexts()[0].pages()[0];
  await page.evaluate(async () => {
    await app.plugins.disablePlugin('obsidian-incremental-reader');
    await app.plugins.enablePlugin('obsidian-incremental-reader');
  });
  await page.waitForTimeout(1200);
  const res = await page.evaluate(() => {
    const p = app.plugins.plugins['obsidian-incremental-reader'];
    if (!p) return { loaded: false };
    const fn = p.activeSessionManager?.handleDoneAction?.toString?.() || '';
    return {
      loaded: true,
      hasRequeueWord: fn.includes('requeue'),
      hasMovedNotice: fn.includes('Moved to end of queue'),
      hasRepeatWord: fn.includes('repeat'),
      fnSnippet: fn.slice(0, 400)
    };
  });
  console.log(JSON.stringify(res, null, 2));
  await browser.close();
})();
