const { chromium } = require('playwright');

(async () => {
    const browser = await chromium.connectOverCDP('http://localhost:8315');
    const page = browser.contexts()[0].pages()[0];

    // Capture console messages
    const logs = [];
    page.on('console', msg => {
        logs.push({ type: msg.type(), text: msg.text() });
    });

    console.log('=== Debug: Done Button Flow ===\n');

    // Open dashboard
    await page.evaluate(async () => {
        await app.commands.executeCommandById('obsidian-incremental-reader:open-dashboard');
    });
    await page.waitForTimeout(1000);

    // Get state before clicking
    const beforeState = await page.evaluate(() => {
        const plugin = app.plugins.plugins['obsidian-incremental-reader'];
        const items = plugin?.queueService?.getItems() || [];

        return {
            queueCount: items.length,
            firstItemPath: items[0]?.path,
            firstItemType: items[0]?.data?.ir_type
        };
    });
    console.log('Before click:', JSON.stringify(beforeState, null, 2));

    // Click Done
    await page.evaluate(() => {
        const doneBtn = document.querySelector('.ir-done-main-btn');
        if (doneBtn) {
            console.log('[DEBUG] Done button found, clicking...');
            doneBtn.click();
        } else {
            console.error('[DEBUG] Done button NOT found!');
        }
    });

    await page.waitForTimeout(2500);

    // Check result
    const afterState = await page.evaluate(() => {
        const modal = document.querySelector('.modal-container');
        return {
            hasModal: !!modal,
            modalText: modal?.innerText?.substring(0, 100) || 'none'
        };
    });
    console.log('After click:', JSON.stringify(afterState, null, 2));

    // Show relevant console logs
    console.log('\n--- Captured Logs ---');
    logs.forEach(l => {
        if (l.text.includes('ASM') || l.text.includes('DEBUG') ||
            l.text.includes('finish') || l.text.includes('queue') ||
            l.type === 'error' || l.type === 'warn') {
            console.log(`[${l.type}] ${l.text}`);
        }
    });

    await page.screenshot({ path: 'screenshots/debug-done.png' });
    console.log('\nScreenshot saved');

    await browser.close();
})();
