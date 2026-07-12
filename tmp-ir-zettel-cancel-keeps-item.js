const { chromium } = require('playwright');
(async () => {
  const browser = await chromium.connectOverCDP('http://127.0.0.1:8316');
  const page = browser.contexts()[0].pages()[0];

  const prep = await page.evaluate(async () => {
    const plugin = app.plugins.plugins['obsidian-incremental-reader'];
    if (!plugin) return { ok: false, reason: 'plugin missing' };

    const item = plugin.queueService.queue.find(i => i.data?.ir_type !== 'anki-batch' && i.path.endsWith('.md') && app.vault.getAbstractFileByPath(i.path));
    if (!item) return { ok: false, reason: 'no eligible markdown item' };

    const file = app.vault.getAbstractFileByPath(item.path);
    if (!file) return { ok: false, reason: 'file missing' };

    await app.fileManager.processFrontMatter(file, (fm) => {
      fm.ir_status = 'queued';
    });

    await app.workspace.getLeaf('tab').openFile(file);
    plugin.activeSessionManager.finishItem(file, false);

    return { ok: true, itemId: item.id, path: item.path };
  });

  if (!prep.ok) {
    console.log(JSON.stringify(prep, null, 2));
    await browser.close();
    return;
  }

  await page.waitForTimeout(700);

  await page.evaluate(() => {
    const buttons = Array.from(document.querySelectorAll('.ir-done-option-btn'));
    const target = buttons.find(btn => (btn.textContent || '').includes('Save zettel + done'));
    if (target) {
      target.click();
    }
  });

  await page.waitForTimeout(700);
  await page.keyboard.press('Escape');
  await page.waitForTimeout(600);

  const result = await page.evaluate(({ itemId, path }) => {
    const plugin = app.plugins.plugins['obsidian-incremental-reader'];
    const item = plugin?.queueService?.queue?.find(i => i.id === itemId);
    const file = app.vault.getAbstractFileByPath(path);
    const fm = file ? app.metadataCache.getFileCache(file)?.frontmatter : null;
    const doneModalOpen = !!document.querySelector('.ir-done-modal');
    const extractionModalOpen = !!document.querySelector('.unified-extraction-modal');
    return {
      itemStillInQueue: !!item,
      frontmatterStatus: fm?.ir_status || null,
      doneModalOpen,
      extractionModalOpen
    };
  }, prep);

  console.log(JSON.stringify({ prep, result }, null, 2));
  await browser.close();
})();
