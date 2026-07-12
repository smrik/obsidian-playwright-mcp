const { chromium } = require('playwright');
(async () => {
  const browser = await chromium.connectOverCDP('http://127.0.0.1:8316');
  const page = browser.contexts()[0].pages()[0];
  await page.evaluate(async () => { await app.plugins.disablePlugin('obsidian-incremental-reader'); await app.plugins.enablePlugin('obsidian-incremental-reader'); });
  await page.waitForTimeout(1000);
  const res = await page.evaluate(async () => {
    const plugin = app.plugins.plugins['obsidian-incremental-reader'];
    const stamp = Date.now().toString();
    const folder = 'IRTmp';
    if (!(await app.vault.adapter.exists(folder))) await app.vault.createFolder(folder);
    const pdfPath = `${folder}/PdfChunk-${stamp}.pdf`;
    await app.vault.createBinary(pdfPath, new Uint8Array([37,80,68,70,45,49,46,52]));
    await plugin.queueService.addItemDirect(pdfPath, {
      ir_type: 'pdf-section',
      ir_status: 'queued',
      ir_created: new Date().toISOString(),
      ir_page_start: 3,
      ir_page_end: 5,
      ir_title: `pdf chunk ${stamp}`
    });
    const item = plugin.queueService.getItems().find(i => i.path === pdfPath);
    const file = app.vault.getAbstractFileByPath(pdfPath);
    const before = { irType: item?.data?.ir_type, exists: !!file };
    const applied = await plugin.activeSessionManager.handleDoneAction(file, 'archive', item);
    const afterExists = !!app.vault.getAbstractFileByPath(pdfPath);
    const stillQueued = plugin.queueService.getItems().some(i => i.id === item.id);
    return { before, applied, afterExists, stillQueued };
  });
  console.log(JSON.stringify(res,null,2));
  await browser.close();
})();
