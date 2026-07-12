const { chromium } = require('playwright');
(async () => {
  const browser = await chromium.connectOverCDP('http://127.0.0.1:8316');
  const page = browser.contexts()[0].pages()[0];
  const res = await page.evaluate(async () => {
    const text = await app.vault.adapter.read('.obsidian/plugins/obsidian-incremental-reader/main.js');
    return {
      hasPluginDataReady: text.includes('pluginDataReady'),
      hasRemoveQueueItemMethod: text.includes('async removeQueueItem(queueItemId)'),
      hasDoneCase: text.includes("case \"done\"") || text.includes("case 'done'"),
      fileLength: text.length
    };
  });
  console.log(JSON.stringify(res, null, 2));
  await browser.close();
})();
