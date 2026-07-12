const { chromium } = require('playwright');
(async () => {
  const browser = await chromium.connectOverCDP('http://127.0.0.1:8316');
  const page = browser.contexts()[0].pages()[0];
  const res = await page.evaluate(() => {
    const p = app.plugins.plugins['obsidian-incremental-reader'];
    return {
      manifest: p?.manifest,
      pluginDir: app.plugins.manifests['obsidian-incremental-reader']?.dir,
      enabled: app.plugins.enabledPlugins.has('obsidian-incremental-reader'),
      loadedPlugins: Object.keys(app.plugins.plugins).filter(id => id.includes('incremental'))
    };
  });
  console.log(JSON.stringify(res, null, 2));
  await browser.close();
})();
