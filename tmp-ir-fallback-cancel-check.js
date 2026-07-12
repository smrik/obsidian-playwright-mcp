const { chromium } = require('playwright');
(async () => {
  const browser = await chromium.connectOverCDP('http://127.0.0.1:8316');
  const page = browser.contexts()[0].pages()[0];
  await page.evaluate(async () => { await app.plugins.disablePlugin('obsidian-incremental-reader'); await app.plugins.enablePlugin('obsidian-incremental-reader'); });
  await page.waitForTimeout(1000);
  const res = await page.evaluate(async () => {
    const plugin = app.plugins.plugins['obsidian-incremental-reader'];
    const stamp = Date.now().toString();
    const inbox = (plugin.settings.inboxPath || 'Inbox/').replace(/\/$/, '');
    if (!(await app.vault.adapter.exists(inbox))) await app.vault.createFolder(inbox);
    const src = `${inbox}/IRFallback-${stamp}.md`;
    await app.vault.create(src, '---\nir_status: queued\nir_type: markdown\n---\n# fallback');
    await plugin.queueService.addItemDirect(src, { ir_type:'markdown', ir_status:'queued', ir_created:new Date().toISOString(), ir_title:`fallback-${stamp}` });
    const item = plugin.queueService.getItems().find(i => i.path===src);
    const file = app.vault.getAbstractFileByPath(src);

    setTimeout(() => {
      const esc = new KeyboardEvent('keydown', { key: 'Escape', bubbles: true });
      document.dispatchEvent(esc);
    }, 450);

    const applied = await plugin.activeSessionManager.handleDoneAction(file, 'done-save', item, 'zettel');
    const inQueue = plugin.queueService.getItems().some(i => i.path===src);
    const exists = !!app.vault.getAbstractFileByPath(src);
    const modalOpen = !!document.querySelector('.unified-extraction-modal');
    return { applied, inQueue, exists, modalOpen };
  });
  console.log(JSON.stringify(res,null,2));
  await browser.close();
})();
