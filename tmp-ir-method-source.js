const { chromium } = require('playwright');
(async () => {
  const browser = await chromium.connectOverCDP('http://127.0.0.1:8316');
  const page = browser.contexts()[0].pages()[0];
  const code = await page.evaluate(() => {
    const p = app.plugins.plugins['obsidian-incremental-reader'];
    return {
      markQueueItemDone: p.markQueueItemDone?.toString(),
      skipQueueItem: p.skipQueueItem?.toString(),
      savePluginData: p.savePluginData?.toString(),
    };
  });
  console.log(code.markQueueItemDone?.slice(0, 800));
  console.log('---');
  console.log(code.skipQueueItem?.slice(0, 500));
  console.log('---');
  console.log(code.savePluginData?.slice(0, 400));
  await browser.close();
})();
