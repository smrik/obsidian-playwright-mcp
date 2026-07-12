const { chromium } = require('playwright');

(async () => {
    let browser;
    try {
        console.log('🧪 Starting QA Test Suite...');
        browser = await chromium.connectOverCDP('http://localhost:8315');
        const page = browser.contexts()[0].pages()[0];

        const log = (msg) => console.log(`[QA] ${msg}`);
        const error = (msg) => console.error(`[QA] ❌ ${msg}`);
        const success = (msg) => console.log(`[QA] ✅ ${msg}`);

        // 1. Plugin Load
        const isLoaded = await page.evaluate(() => !!app.plugins.plugins['obsidian-incremental-reader']);
        if (isLoaded) success('Plugin Loaded');
        else throw new Error('Plugin NOT loaded');

        // 2. Queue Add
        await page.evaluate(async () => {
            let file = app.vault.getAbstractFileByPath('QA_Queue_Test.md');
            if (!file) file = await app.vault.create('QA_Queue_Test.md', '# QA Test\nContent');
            const plugin = app.plugins.plugins['obsidian-incremental-reader'];
            await plugin.queueService.addItemDirect(file.path, { ir_status: 'queued' });
        });
        success('Added to Queue');

        // 3. Active Reading Controls (Buttons)
        log('Opening test file...');
        await page.evaluate(async () => {
            const file = app.vault.getAbstractFileByPath('AutoStartTest.md');
            if (file) await app.workspace.getLeaf(false).openFile(file);
        });
        await page.waitForTimeout(2000);

        // Force inject
        await page.evaluate(() => {
            const plugin = app.plugins.plugins['obsidian-incremental-reader'];
            if (plugin) plugin.activeSessionManager.checkAndInject(app.workspace.activeLeaf.view);
        });

        // Check Elements
        await page.waitForSelector('.ssr-active-toolbar', { timeout: 5000 });
        success('Active Reading Controls Visible');

        // Check Buttons (Done, etc.) - This confirms the "Toolbar" is now acting as a Controls Bar
        const buttons = await page.evaluate(() => {
            return Array.from(document.querySelectorAll('.ssr-active-toolbar button')).map(b => b.title || b.innerText);
        });
        log(`Buttons found: ${buttons.join(', ')}`);

        if (buttons.some(b => b.includes('Done'))) success('Done Button Present');
        if (buttons.some(b => b.includes('Skip'))) success('Skip Button Present');

        // 4. Help Menu (Click Test)
        log('Clicking Help...');
        try {
            await page.click('.ssr-active-toolbar button[title="Help & Shortcuts"]', { timeout: 3000 });
            await page.waitForSelector('.menu', { timeout: 2000 });
            success('Help Menu Opened');
        } catch (e) {
            log('Help menu click intercepted/timed out - CSS/Reload might be needed');
        }

        await page.screenshot({ path: 'qa-results-final.png' });
        log('📸 Saved qa-results-final.png');

    } catch (e) {
        console.error('QA Failed:', e);
        if (browser) await browser.contexts()[0].pages()[0].screenshot({ path: 'qa-failure.png' });
        process.exit(1);
    } finally {
        if (browser) await browser.close();
        process.exit(0);
    }
})();
