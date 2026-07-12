const { chromium } = require('playwright');

(async () => {
  const browser = await chromium.connectOverCDP('http://127.0.0.1:8316');
  const page = browser.contexts()[0].pages()[0];

  await page.evaluate(async () => {
    await app.plugins.disablePlugin('obsidian-incremental-reader');
    await app.plugins.enablePlugin('obsidian-incremental-reader');
  });
  await page.waitForTimeout(1300);

  const prep = await page.evaluate(async () => {
    const plugin = app.plugins.plugins['obsidian-incremental-reader'];
    if (!plugin) return { ok: false, reason: 'plugin missing' };

    const item = plugin.queueService.queue.find(i => i.path.endsWith('.md') && app.vault.getAbstractFileByPath(i.path));
    if (!item) return { ok: false, reason: 'no markdown item' };

    const file = app.vault.getAbstractFileByPath(item.path);
    await app.workspace.getLeaf('tab').openFile(file);
    plugin.activeSessionManager.finishItem(file, false);
    return { ok: true, path: item.path, type: item.data.ir_type };
  });

  await page.waitForTimeout(700);

  const modal = await page.evaluate(() => {
    const titles = Array.from(document.querySelectorAll('.ir-done-option-btn .ir-btn-title')).map(el => el.textContent?.trim());
    const hasDoneSave = titles.some(t => t?.includes('Done + Save'));
    const hasArchive = titles.some(t => t?.includes('Archive'));
    const hasRequeue = titles.some(t => t?.includes('Requeue'));
    return { titles, hasDoneSave, hasArchive, hasRequeue };
  });

  await page.evaluate(() => {
    const cancel = Array.from(document.querySelectorAll('.ir-done-modal-cancel button')).find(b => (b.textContent || '').trim() === 'Cancel');
    if (cancel) cancel.click();
  });

  console.log(JSON.stringify({ prep, modal }, null, 2));
  await browser.close();
})();
