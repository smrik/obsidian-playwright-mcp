const { chromium } = require('playwright');

(async () => {
  let browser;
  const results = [];
  const add = (name, pass, detail = '') => {
    results.push({ name, pass, detail });
    console.log(`${pass ? 'PASS' : 'FAIL'} - ${name}${detail ? ` :: ${detail}` : ''}`);
  };

  try {
    browser = await chromium.connectOverCDP('http://127.0.0.1:8316');
    const page = browser.contexts()[0].pages()[0];
    const errors = [];
    page.on('console', (msg) => {
      if (msg.type() === 'error') {
        const text = msg.text();
        if (text.toLowerCase().includes('incremental') || text.toLowerCase().includes('ir')) {
          errors.push(text);
        }
      }
    });

    await page.screenshot({ path: 'C:/Projects/02-Active-Development/obsidian-playwright-mcp/screenshots/ir-before-beta.png' });

    const checks = await page.evaluate(async () => {
      const plugin = app.plugins.plugins['obsidian-incremental-reader'];
      if (!plugin) return { loaded: false };

      const names = Object.getOwnPropertyNames(Object.getPrototypeOf(plugin));
      const doneCode = plugin.activeSessionManager?.handleDoneAction?.toString() || '';
      const finishCode = plugin.activeSessionManager?.finishItem?.toString() || '';
      const saveCode = plugin.savePluginData?.toString() || '';
      const notesCode = plugin.openWebArticle?.toString() || '';
      const splitCode = (window.require?.cache ? Object.values(window.require.cache) : [])
        .map((m) => m?.exports)
        .filter(Boolean)
        .map((e) => String(e))
        .join('\n');

      const beforeLeaves = app.workspace.getLeavesOfType('file-explorer').length;
      await app.commands.executeCommandById('obsidian-incremental-reader:open-dashboard');
      const afterLeaves = app.workspace.getLeavesOfType('file-explorer').length;

      return {
        loaded: true,
        hasRemoveQueueItem: names.includes('removeQueueItem'),
        hasRemoveSource: names.includes('removeQueueSourceByItemId'),
        hasRequeueSource: names.includes('requeueSourceByItemId'),
        hasDoneAction: doneCode.includes('case "done"') || doneCode.includes("case 'done'"),
        hasZettelAction: doneCode.includes('case "zettel"') || doneCode.includes("case 'zettel'"),
        hasAnkiBypass: finishCode.includes('isAnkiBatch'),
        hasSaveGuard: saveCode.includes('pluginDataReady'),
        hasSourceUrlNoteLine: notesCode.includes('Source URL:'),
        sidebarPreserved: beforeLeaves === afterLeaves,
        beforeLeaves,
        afterLeaves,
        queueSize: plugin.queueService?.queue?.length ?? 0,
      };
    });

    add('Plugin loaded', checks.loaded, `queue=${checks.queueSize}`);
    add('Per-segment remove available', checks.hasRemoveQueueItem);
    add('Source-level remove available', checks.hasRemoveSource);
    add('Source-level requeue available', checks.hasRequeueSource);
    add('Done modal action includes done', checks.hasDoneAction);
    add('Done modal action includes zettel', checks.hasZettelAction);
    add('Anki completion bypass present', checks.hasAnkiBypass);
    add('Settings save guard present', checks.hasSaveGuard);
    add('Web notes include source URL line', checks.hasSourceUrlNoteLine);
    add('Sidebar leaves preserved', checks.sidebarPreserved, `${checks.beforeLeaves} -> ${checks.afterLeaves}`);

    await page.waitForTimeout(800);
    await page.screenshot({ path: 'C:/Projects/02-Active-Development/obsidian-playwright-mcp/screenshots/ir-after-beta.png' });

    add('No incremental-reader console errors during checks', errors.length === 0, errors.slice(0, 3).join(' | '));

    const failed = results.filter(r => !r.pass).length;
    console.log(`SUMMARY: ${results.length - failed} passed, ${failed} failed`);
    process.exitCode = failed > 0 ? 1 : 0;
  } catch (err) {
    console.error('Verification failure:', err);
    process.exitCode = 1;
  } finally {
    if (browser) await browser.close();
  }
})();
