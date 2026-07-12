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
    const names = p ? Object.getOwnPropertyNames(Object.getPrototypeOf(p)) : [];
    return {
      loaded: !!p,
      hasRemoveQueueItem: names.includes('removeQueueItem'),
      hasRemoveSource: names.includes('removeQueueSourceByItemId'),
      hasRequeueSource: names.includes('requeueSourceByItemId'),
      hasDoneAction: (p?.activeSessionManager?.handleDoneAction?.toString() || '').includes("case 'done'"),
      hasZettelAction: (p?.activeSessionManager?.handleDoneAction?.toString() || '').includes("case 'zettel'"),
      hasAnkiBypass: (p?.activeSessionManager?.finishItem?.toString() || '').includes('isAnkiBatch'),
      hasSaveGuard: (p?.savePluginData?.toString() || '').includes('pluginDataReady'),
      hasSourceUrlInWebNote: (p?.openWebArticle?.toString() || '').includes('Source URL:'),
      methods: names
    };
  });
  console.log(JSON.stringify(res, null, 2));
  await browser.close();
})();
