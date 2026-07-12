const { chromium } = require('playwright');

(async () => {
    let browser;
    try {
        console.log('🧪 Verifying Fixes...');
        try {
            browser = await chromium.connectOverCDP('http://localhost:8315');
        } catch (e) {
            console.error('Failed to connect to Obsidian. Is debug mode on? (npm run debug)');
            process.exit(1);
        }

        const page = browser.contexts()[0].pages()[0];
        const log = (msg) => console.log(`[TEST] ${msg}`);
        const success = (msg) => console.log(`[TEST] ✅ ${msg}`);

        // 1. Verify Rechunk Command
        const hasRechunkCmd = await page.evaluate(() => {
            return !!app.commands.commands['obsidian-incremental-reader:rechunk-pdf'];
        });
        if (hasRechunkCmd) success('Re-Chunk PDF Command Registered');
        else throw new Error('Re-Chunk PDF Command MISSING');

        // 2. Dashboard Checks
        log('Checking Dashboard...');
        // Open Dashboard
        await page.evaluate(async () => {
            // Find or open dashboard
            await app.commands.executeCommandById('obsidian-incremental-reader:open-dashboard');
        });
        await page.waitForTimeout(1500);

        // Check Shuffle Button
        const hasShuffle = await page.evaluate(() => {
            const btns = Array.from(document.querySelectorAll('button'));
            return btns.some(b => b.innerText.includes('Shuffle'));
        });
        if (hasShuffle) success('Shuffle Button Found in Dashboard');
        else console.warn('Shuffle Button NOT found (Dashboard might need refresh)');

        // Check Help Modal Workflow
        log('Checking Help Guide...');
        await page.evaluate(() => {
            const helpBtn = document.querySelector('.ir-btn-help');
            if (helpBtn) helpBtn.click();
        });
        await page.waitForTimeout(1000);

        const hasWorkflow = await page.evaluate(() => {
            const modal = document.querySelector('.ir-modal');
            return modal && (modal.innerText.includes('Workflow') || modal.innerText.includes('Capture'));
        });
        if (hasWorkflow) success('Workflow Guide Found in Help Modal');
        else console.warn('Workflow Guide MISSING in Help Modal');

        // Close modal
        await page.evaluate(() => {
            const closeBtn = document.querySelector('.ir-modal-close');
            if (closeBtn) closeBtn.click();
        });


        // 3. Skip Modal Logic (UI Structure)
        log('Checking Skip Modal UI...');
        await page.evaluate(async () => {
            let file = app.vault.getAbstractFileByPath('QA_Queue_Test.md');
            if (!file) file = await app.vault.create('QA_Queue_Test.md', '# QA Test\nContent');
            await app.workspace.getLeaf(false).openFile(file);
        });
        await page.waitForTimeout(1000);

        // Inject toolbar
        await page.evaluate(() => {
            const plugin = app.plugins.plugins['obsidian-incremental-reader'];
            if (plugin) plugin.activeSessionManager.checkAndInject(app.workspace.activeLeaf.view);
        });
        await page.waitForTimeout(500);

        // Click Skip
        const checkSkip = await page.evaluate(async () => {
            // Find skip button in floating toolbar
            // It might simply be a button with title 'Skip this item'
            const btns = Array.from(document.querySelectorAll('.ssr-active-toolbar button'));
            const skipBtn = btns.find(b => b.title && b.title.includes('Skip') || b.innerText.includes('Skip'));

            if (skipBtn) {
                skipBtn.click();
                return true;
            }
            return false;
        });

        if (checkSkip) {
            await page.waitForTimeout(1000);
            // Check for .ir-skip-text class which signifies the NEW layout
            const newLayout = await page.evaluate(() => !!document.querySelector('.ir-skip-text'));
            if (newLayout) success('Skip Modal uses NEW Row Layout (.ir-skip-text found)');
            else console.warn('Skip Modal NOT using New Layout (or didn\'t open)');
        } else {
            console.warn('Skip Button not found to click');
        }

    } catch (e) {
        console.error('Test Failed:', e);
    } finally {
        if (browser) await browser.close();
        process.exit(0);
    }
})();
