const { chromium } = require('playwright');
(async () => {
  const browser = await chromium.connectOverCDP('http://127.0.0.1:8315');
  const page = browser.contexts()[0].pages()[0];
  const result = await page.evaluate(() => {
    const plugin = app.plugins.plugins['obsidian-incremental-reader'];
    if (!plugin) return { ok:false };
    const proto = Object.getPrototypeOf(plugin);
    const names = Object.getOwnPropertyNames(proto);
    return {
      ok:true,
      type: plugin.constructor?.name,
      methodCount: names.length,
      hasRemoveQueueItem: names.includes('removeQueueItem'),
      hasRemoveQueueSourceByItemId: names.includes('removeQueueSourceByItemId'),
      hasRequeueSourceByItemId: names.includes('requeueSourceByItemId'),
      sample: names.slice(0, 80)
    };
  });
  console.log(JSON.stringify(result, null, 2));
  await browser.close();
})();
