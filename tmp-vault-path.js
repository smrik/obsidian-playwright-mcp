const { chromium } = require('playwright');
(async () => {
  const browser = await chromium.connectOverCDP('http://127.0.0.1:8316');
  const page = browser.contexts()[0].pages()[0];
  const res = await page.evaluate(() => ({
    vaultName: app.vault.getName(),
    basePath: app.vault.adapter.basePath,
    cwdHint: app.vault.configDir,
    activeFile: app.workspace.getActiveFile()?.path || null,
    pluginPath: `${app.vault.configDir}/plugins/obsidian-incremental-reader/main.js`
  }));
  console.log(JSON.stringify(res, null, 2));
  await browser.close();
})();
