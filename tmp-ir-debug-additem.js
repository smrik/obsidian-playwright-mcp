const { chromium } = require('playwright');
(async () => {
  const browser = await chromium.connectOverCDP('http://127.0.0.1:8316');
  const page = browser.contexts()[0].pages()[0];
  await page.evaluate(async () => { await app.plugins.disablePlugin('obsidian-incremental-reader'); await app.plugins.enablePlugin('obsidian-incremental-reader'); });
  await page.waitForTimeout(1000);
  const res = await page.evaluate(async () => {
    const plugin = app.plugins.plugins['obsidian-incremental-reader'];
    const stamp = `${Date.now()}`;
    const inbox = (plugin.settings.inboxPath || 'Inbox/').replace(/\/$/, '');
    if (!(await app.vault.adapter.exists(inbox))) await app.vault.createFolder(inbox);
    const source = `${inbox}/IRDebug-${stamp}.md`;
    await app.vault.create(source, '# test');
    await plugin.queueService.addItemDirect(source, { ir_type: 'markdown', ir_status: 'queued', ir_created: new Date().toISOString(), ir_title: 'debug' });
    const all = plugin.queueService.getItems();
    return { source, queueLen: all.length, last5: all.slice(-5).map(i => ({id:i.id,path:i.path,type:i.data?.ir_type,status:i.data?.ir_status})), found: all.find(i => i.path===source) || null };
  });
  console.log(JSON.stringify(res,null,2));
  await browser.close();
})();
