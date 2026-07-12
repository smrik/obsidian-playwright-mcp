const { chromium } = require('playwright');
(async () => {
  const browser = await chromium.connectOverCDP('http://127.0.0.1:8316');
  const page = browser.contexts()[0].pages()[0];

  const prep = await page.evaluate(async () => {
    const plugin = app.plugins.plugins['obsidian-incremental-reader'];
    if (!plugin) return { ok: false, reason: 'plugin missing' };

    const item = plugin.queueService.queue.find(i => i.path.endsWith('.md') && app.vault.getAbstractFileByPath(i.path));
    if (!item) return { ok: false, reason: 'no markdown queue item' };

    const file = app.vault.getAbstractFileByPath(item.path);
    if (!file) return { ok: false, reason: 'file missing' };

    await app.workspace.getLeaf('tab').openFile(file);
    plugin.activeSessionManager.finishItem(file, false);
    return { ok: true, path: item.path };
  });

  if (!prep.ok) {
    console.log(JSON.stringify(prep, null, 2));
    await browser.close();
    return;
  }

  await page.waitForTimeout(700);

  const modal = await page.evaluate(() => {
    const titles = Array.from(document.querySelectorAll('.ir-done-option-btn .ir-btn-title')).map(el => el.textContent?.trim());
    const descs = Array.from(document.querySelectorAll('.ir-done-option-btn .ir-btn-desc')).map(el => el.textContent?.trim());
    const metas = Array.from(document.querySelectorAll('.ir-done-option-btn .ir-btn-meta')).map(el => el.textContent?.trim());
    const hint = document.querySelector('.ir-done-modal-hint')?.textContent?.trim() || null;
    const hasCancel = !!Array.from(document.querySelectorAll('.ir-done-modal-cancel button')).find(b => (b.textContent || '').trim() === 'Cancel');
    return { titles, descs, metas, hint, hasCancel, modalOpen: !!document.querySelector('.ir-done-modal') };
  });

  console.log(JSON.stringify({ prep, modal }, null, 2));

  await page.evaluate(() => {
    const cancel = Array.from(document.querySelectorAll('.ir-done-modal-cancel button')).find(b => (b.textContent || '').trim() === 'Cancel');
    if (cancel) cancel.click();
  });

  await browser.close();
})();
