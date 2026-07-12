const fs = require('fs');
const path = require('path');
const { chromium } = require('playwright');

(async () => {
  const browser = await chromium.connectOverCDP('http://127.0.0.1:8316');
  const page = browser.contexts()[0].pages()[0];
  const info = await page.evaluate(() => {
    const plugin = app.plugins.plugins['obsidian-incremental-reader'];
    return {
      vault: app.vault.getName(),
      pluginLoaded: !!plugin,
      settings: plugin?.settings || null,
    };
  });
  const dataPath = path.join("c:/Patrik's Vault/ObsidianDev", '.obsidian', 'plugins', 'obsidian-incremental-reader', 'data.json');
  const disk = JSON.parse(fs.readFileSync(dataPath, 'utf8')).settings;
  console.log(JSON.stringify({ info, disk }, null, 2));
  await browser.close();
})();
