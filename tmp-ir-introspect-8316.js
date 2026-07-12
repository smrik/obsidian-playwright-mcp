const { chromium } = require('playwright');
(async () => {
  const browser = await chromium.connectOverCDP('http://127.0.0.1:8316');
  const page = browser.contexts()[0].pages()[0];
  const result = await page.evaluate(() => {
    const plugin = app.plugins.plugins['obsidian-incremental-reader'];
    if (!plugin) return { ok:false };
    const names = Object.getOwnPropertyNames(Object.getPrototypeOf(plugin));
    return {
      ok:true,
      version: plugin.manifest?.version,
      hasRemoveQueueItem: names.includes('removeQueueItem'),
      hasRemoveQueueSourceByItemId: names.includes('removeQueueSourceByItemId'),
      hasRequeueSourceByItemId: names.includes('requeueSourceByItemId'),
      hasDoneAction: (plugin.activeSessionManager?.handleDoneAction?.toString() || '').includes("case 'done'"),
      hasZettelAction: (plugin.activeSessionManager?.handleDoneAction?.toString() || '').includes("case 'zettel'"),
      hasAnkiBypass: (plugin.activeSessionManager?.finishItem?.toString() || '').includes('isAnkiBatch'),
      hasSaveGuard: (plugin.savePluginData?.toString() || '').includes('pluginDataReady'),
      hasSourceUrlInWebNote: (plugin.openWebArticle?.toString() || '').includes('Source URL:'),
      methods: names.slice(0, 65)
    };
  });
  console.log(JSON.stringify(result, null, 2));
  await page.screenshot({ path: 'C:/Projects/02-Active-Development/obsidian-playwright-mcp/screenshots/ir-beta-after.png' });
  await browser.close();
})();
