const fs = require('fs');
const path = require('path');
const { chromium } = require('playwright');

(async () => {
  const browser = await chromium.connectOverCDP('http://127.0.0.1:8315');
  const page = browser.contexts()[0].pages()[0];

  const snapshot = async (label) => {
    const info = await page.evaluate(() => {
      const plugin = app.plugins.plugins['obsidian-incremental-reader'];
      return {
        label: 'runtime',
        vault: app.vault.getName(),
        configDir: app.vault.configDir,
        pluginLoaded: !!plugin,
        settings: plugin?.settings || null,
      };
    });

    const dataPath = path.join("c:/Patrik's Vault/ObsidianDev", '.obsidian', 'plugins', 'obsidian-incremental-reader', 'data.json');
    let disk = null;
    if (fs.existsSync(dataPath)) {
      try {
        const parsed = JSON.parse(fs.readFileSync(dataPath, 'utf8'));
        disk = parsed.settings || null;
      } catch (e) {
        disk = { parseError: String(e) };
      }
    }

    return { label, info, disk };
  };

  const before = await snapshot('before');

  await page.evaluate(async () => {
    await app.plugins.disablePlugin('obsidian-incremental-reader');
    await app.plugins.enablePlugin('obsidian-incremental-reader');
  });

  await page.waitForTimeout(2000);

  const after = await snapshot('after');

  console.log(JSON.stringify({ before, after }, null, 2));
  await browser.close();
})();
