const { chromium } = require('playwright');

(async () => {
  const browser = await chromium.connectOverCDP('http://127.0.0.1:8316');
  const page = browser.contexts()[0].pages()[0];

  await page.evaluate(async () => {
    await app.plugins.disablePlugin('obsidian-incremental-reader');
    await app.plugins.enablePlugin('obsidian-incremental-reader');
  });
  await page.waitForTimeout(1000);

  const result = await page.evaluate(async () => {
    const plugin = app.plugins.plugins['obsidian-incremental-reader'];
    if (!plugin) return { ok: false, reason: 'plugin missing' };

    const now = Date.now();
    const stamp = `${now}`;

    const ensureFolder = async (folder) => {
      const clean = folder.endsWith('/') ? folder.slice(0, -1) : folder;
      if (!(await app.vault.adapter.exists(clean))) {
        await app.vault.createFolder(clean);
      }
      return clean;
    };

    const s = plugin.settings;
    const inbox = await ensureFolder(s.inboxPath || 'Inbox');
    const extracts = await ensureFolder(s.extractsPath || 'Extracts');
    const archive = await ensureFolder(s.archivePath || 'Archive');
    const summaries = await ensureFolder(s.summariesPath || 'Summaries');

    const queueTail = () => plugin.queueService.getItems().slice(-8).map(i => ({ id: i.id, path: i.path, type: i.data?.ir_type }));

    // Case 1
    const source1 = `${inbox}/IRTest-Source-${stamp}.md`;
    const notes1 = `${extracts}/IRTest-Source-${stamp} - Notes.md`;
    await app.vault.create(source1, '---\nir_status: queued\nir_type: markdown\n---\n# Source');
    await app.vault.create(notes1, '# Notes for done-save');
    await plugin.queueService.addItemDirect(source1, {
      ir_type: 'markdown',
      ir_status: 'queued',
      ir_created: new Date().toISOString(),
      ir_title: `IRTest Source ${stamp}`
    });

    const item1 = plugin.queueService.getItems().find(i => i.path === source1);
    if (!item1) {
      return { ok: false, reason: 'item1 missing', queueTail: queueTail(), source1 };
    }
    const file1 = app.vault.getAbstractFileByPath(source1);
    const applied1 = await plugin.activeSessionManager.handleDoneAction(file1, 'done-save', item1, 'summary');

    const source1Archived = app.vault.getMarkdownFiles().some(f => f.path.startsWith(`${archive}/`) && f.basename === `IRTest-Source-${stamp}`);
    const notes1Moved = app.vault.getMarkdownFiles().some(f => f.path.startsWith(`${summaries}/`) && f.basename.includes(`IRTest-Source-${stamp} - Notes`));
    const queue1StillThere = plugin.queueService.getItems().some(i => i.path === source1);

    // Case 2
    const source2 = `${inbox}/IRTest-PdfChunk-${stamp}.md`;
    await app.vault.create(source2, '---\nir_status: queued\nir_type: markdown\n---\n# PDF-like source');
    await plugin.queueService.addItemDirect(source2, {
      ir_type: 'pdf-section',
      ir_status: 'queued',
      ir_created: new Date().toISOString(),
      ir_title: `IRTest PDF chunk ${stamp}`,
      ir_page_start: 10,
      ir_page_end: 20
    });
    const item2 = plugin.queueService.getItems().find(i => i.path === source2);
    if (!item2) {
      return { ok: false, reason: 'item2 missing', queueTail: queueTail(), source2 };
    }
    const file2 = app.vault.getAbstractFileByPath(source2);
    const applied2 = await plugin.activeSessionManager.handleDoneAction(file2, 'archive', item2);
    const source2StillExists = !!app.vault.getAbstractFileByPath(source2);
    const queue2StillThere = plugin.queueService.getItems().some(i => i.id === item2.id);

    return {
      ok: true,
      case1: { applied1, source1Archived, notes1Moved, queue1StillThere },
      case2: { applied2, source2StillExists, queue2StillThere },
      paths: { inbox, extracts, archive, summaries }
    };
  });

  console.log(JSON.stringify(result, null, 2));
  await browser.close();
})();
