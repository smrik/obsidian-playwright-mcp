const { chromium } = require('playwright');

(async () => {
  const browser = await chromium.connectOverCDP('http://127.0.0.1:8316');
  const page = browser.contexts()[0].pages()[0];

  await page.evaluate(async () => {
    await app.plugins.disablePlugin('obsidian-incremental-reader');
    await app.plugins.enablePlugin('obsidian-incremental-reader');
  });
  await page.waitForTimeout(1200);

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

    const settings = plugin.settings;
    const inbox = await ensureFolder(settings.inboxPath || 'Inbox');
    const extracts = await ensureFolder(settings.extractsPath || 'Extracts');
    const archive = await ensureFolder(settings.archivePath || 'Archive');
    const zettels = await ensureFolder(settings.zettelkastenPath || 'Zettelkasten');
    const summaries = await ensureFolder(settings.summariesPath || 'Summaries');

    // Case 1: Done+Save(summary) moves notes + archives source
    const source1 = `${inbox}/IRTest-Source-${stamp}.md`;
    const notes1 = `${extracts}/IRTest-Source-${stamp} - Notes.md`;
    await app.vault.create(source1, '---\nir_status: queued\nir_type: markdown\n---\n\n# Source');
    await app.vault.create(notes1, '# Notes\n\nSome summary-worthy content');
    await plugin.queueService.addItemDirect(source1, {
      ir_type: 'markdown',
      ir_status: 'queued',
      ir_created: new Date().toISOString(),
      ir_title: `IRTest Source ${stamp}`
    });

    let item1 = plugin.queueService.getItems().find(i => i.path === source1);
    const file1 = app.vault.getAbstractFileByPath(source1);
    const applied1 = await plugin.activeSessionManager.handleDoneAction(file1, 'done-save', item1, 'summary');

    const source1Archived = app.vault.getMarkdownFiles().some(f => f.path.startsWith(`${archive}/`) && f.basename === `IRTest-Source-${stamp}`);
    const notes1Moved = app.vault.getMarkdownFiles().some(f => f.path.startsWith(`${summaries}/`) && f.basename.includes(`IRTest-Source-${stamp} - Notes`));
    const queue1StillThere = plugin.queueService.getItems().some(i => i.path === source1);

    // Case 2: Archive on pdf-section removes only current chunk and keeps source file in place
    const source2 = `${inbox}/IRTest-PdfChunk-${stamp}.md`;
    await app.vault.create(source2, '---\nir_status: queued\nir_type: markdown\n---\n\n# PDF-like chunk source');
    await plugin.queueService.addItemDirect(source2, {
      ir_type: 'pdf-section',
      ir_status: 'queued',
      ir_created: new Date().toISOString(),
      ir_title: `IRTest PDF chunk ${stamp}`,
      ir_page_start: 10,
      ir_page_end: 20
    });
    const item2 = plugin.queueService.getItems().find(i => i.path === source2 && i.data.ir_type === 'pdf-section');
    const file2 = app.vault.getAbstractFileByPath(source2);
    const applied2 = await plugin.activeSessionManager.handleDoneAction(file2, 'archive', item2);
    const source2StillExists = !!app.vault.getAbstractFileByPath(source2);
    const queue2StillThere = plugin.queueService.getItems().some(i => i.id === item2.id);

    // Case 3: Done+Save fallback if notes missing (cancel keeps item active)
    const source3 = `${inbox}/IRTest-Fallback-${stamp}.md`;
    await app.vault.create(source3, '---\nir_status: queued\nir_type: markdown\n---\n\n# Fallback source');
    await plugin.queueService.addItemDirect(source3, {
      ir_type: 'markdown',
      ir_status: 'queued',
      ir_created: new Date().toISOString(),
      ir_title: `IRTest Fallback ${stamp}`
    });
    const item3 = plugin.queueService.getItems().find(i => i.path === source3);
    const file3 = app.vault.getAbstractFileByPath(source3);

    setTimeout(() => {
      const escEvent = new KeyboardEvent('keydown', { key: 'Escape', bubbles: true });
      document.dispatchEvent(escEvent);
    }, 400);

    const applied3 = await plugin.activeSessionManager.handleDoneAction(file3, 'done-save', item3, 'zettel');
    const queue3StillThere = plugin.queueService.getItems().some(i => i.path === source3);
    const source3StillExists = !!app.vault.getAbstractFileByPath(source3);

    return {
      ok: true,
      paths: { inbox, extracts, archive, zettels, summaries },
      case1: { applied1, source1Archived, notes1Moved, queue1StillThere },
      case2: { applied2, source2StillExists, queue2StillThere },
      case3: { applied3, queue3StillThere, source3StillExists }
    };
  });

  console.log(JSON.stringify(result, null, 2));
  await browser.close();
})();
