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
    const source = `${inbox}/IRTrace-PdfChunk-${stamp}.md`;
    await app.vault.create(source, '# chunk');
    await plugin.queueService.addItemDirect(source, { ir_type:'pdf-section', ir_status:'queued', ir_created:new Date().toISOString(), ir_page_start:1, ir_page_end:2, ir_title:`trace-${stamp}` });
    const item = plugin.queueService.getItems().find(i => i.path===source);
    const file = app.vault.getAbstractFileByPath(source);
    const beforeExists = !!file;
    const applied = await plugin.activeSessionManager.handleDoneAction(file, 'archive', item);
    await new Promise(r => setTimeout(r, 150));
    const base = `IRTrace-PdfChunk-${stamp}`;
    const matches = app.vault.getMarkdownFiles().filter(f => f.basename === base).map(f => f.path);
    const byPath = app.vault.getAbstractFileByPath(source);
    return { source, beforeExists, applied, byPath: byPath ? byPath.path : null, matches, queueStill: plugin.queueService.getItems().some(i => i.id===item.id) };
  });
  console.log(JSON.stringify(res,null,2));
  await browser.close();
})();
