const { chromium } = require('playwright');

(async () => {
  let browser;
  const checks = [];
  const add = (name, pass, detail = '') => checks.push({ name, pass, detail });

  try {
    browser = await chromium.connectOverCDP('http://127.0.0.1:8315');
    const page = browser.contexts()[0].pages()[0];

    const pluginInfo = await page.evaluate(() => {
      const plugin = app?.plugins?.plugins?.['obsidian-incremental-reader'];
      if (!plugin) return { loaded: false };
      return {
        loaded: true,
        version: plugin.manifest?.version || 'unknown',
        hasDoneById: typeof plugin.markQueueItemDone === 'function',
        hasSkipById: typeof plugin.skipQueueItem === 'function',
        hasRemoveById: typeof plugin.removeQueueItem === 'function',
        hasRemoveSource: typeof plugin.removeQueueSourceByItemId === 'function',
        hasRequeueSource: typeof plugin.requeueSourceByItemId === 'function',
      };
    });

    add('Plugin loaded', pluginInfo.loaded, JSON.stringify(pluginInfo));

    if (pluginInfo.loaded) {
      const codeChecks = await page.evaluate(() => {
        const plugin = app.plugins.plugins['obsidian-incremental-reader'];
        const asm = plugin.activeSessionManager;
        const handleDoneActionCode = asm?.handleDoneAction?.toString() || '';
        const finishItemCode = asm?.finishItem?.toString() || '';
        const savePluginDataCode = plugin.savePluginData?.toString() || '';
        

        return {
          hasDoneAction: handleDoneActionCode.includes("case 'done'"),
          hasZettelAction: handleDoneActionCode.includes("case 'zettel'"),
          hasAnkiBypass: finishItemCode.includes('isAnkiBatch'),
          hasSaveGuard: savePluginDataCode.includes('pluginDataReady'),
          hasNotesSourceUrl: (plugin.openWebArticle?.toString() || '').includes('Source URL:'),
        };
      });

      add('Done action implemented', codeChecks.hasDoneAction, JSON.stringify(codeChecks));
      add('Zettel action implemented', codeChecks.hasZettelAction, JSON.stringify(codeChecks));
      add('Anki done bypass implemented', codeChecks.hasAnkiBypass, JSON.stringify(codeChecks));
      add('Settings save guard implemented', codeChecks.hasSaveGuard, JSON.stringify(codeChecks));
      add('Web notes include Source URL', codeChecks.hasNotesSourceUrl, JSON.stringify(codeChecks));

      const uiChecks = await page.evaluate(async () => {
        const beforeLeaves = app.workspace.getLeavesOfType('file-explorer').length;
        await app.commands.executeCommandById('obsidian-incremental-reader:open-dashboard');
        const afterLeaves = app.workspace.getLeavesOfType('file-explorer').length;

        const plugin = app.plugins.plugins['obsidian-incremental-reader'];
        const queueStore = plugin?.queueService?.queue || [];

        return {
          sidebarPreserved: beforeLeaves === afterLeaves,
          beforeLeaves,
          afterLeaves,
          queueItems: queueStore.length,
        };
      });

      add('Sidebar leaves preserved when opening dashboard', uiChecks.sidebarPreserved, JSON.stringify(uiChecks));

      await page.screenshot({ path: 'C:/Projects/02-Active-Development/obsidian-playwright-mcp/screenshots/ir-beta-after.png' });
    }

    console.log('MCP-style Obsidian Verification Results:');
    for (const check of checks) {
      console.log(`${check.pass ? 'PASS' : 'FAIL'} - ${check.name}${check.detail ? ' :: ' + check.detail : ''}`);
    }

    const failed = checks.filter(c => !c.pass).length;
    process.exitCode = failed > 0 ? 1 : 0;
  } catch (err) {
    console.error('Verification script failed:', err);
    process.exitCode = 1;
  } finally {
    if (browser) await browser.close();
  }
})();
