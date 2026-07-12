const { chromium } = require('playwright');
(async () => {
  const browser = await chromium.connectOverCDP('http://127.0.0.1:8315');
  const page = browser.contexts()[0].pages()[0];
  await page.evaluate(async () => {
    await app.plugins.disablePlugin('obsidian-incremental-reader');
    await app.plugins.enablePlugin('obsidian-incremental-reader');
  });
  await page.waitForTimeout(1200);
  const info = await page.evaluate(() => {
    const plugin = app.plugins.plugins['obsidian-incremental-reader'];
    return {
      version: plugin?.manifest?.version,
      hasRemoveById: typeof plugin?.removeQueueItem === 'function',
      hasRemoveSource: typeof plugin?.removeQueueSourceByItemId === 'function',
      hasRequeueSource: typeof plugin?.requeueSourceByItemId === 'function'
    };
  });
  console.log(JSON.stringify(info));
  await browser.close();
})();
