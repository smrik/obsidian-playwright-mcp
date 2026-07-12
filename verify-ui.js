const { chromium } = require('playwright');

(async () => {
    try {
        const browser = await chromium.connectOverCDP('http://localhost:8315');
        const window = browser.contexts()[0].pages()[0];

        console.log('Connected.');

        // 1. Check for Ribbon Icon
        const ribbonIcon = await window.evaluate(() => {
            return !!document.querySelector('.workspace-ribbon-collapse-btn') ||
                !!document.querySelector('.side-dock-ribbon-action[aria-label="Open Incremental Reader"]');
        });
        console.log(`Ribbon Icon Check: ${ribbonIcon}`);

        // 2. Open Dashboard Command
        console.log('Opening Dashboard...');
        await window.evaluate(() => {
            app.commands.executeCommandById('obsidian-incremental-reader:open-dashboard');
        });

        // Wait for Dashboard
        await new Promise(r => setTimeout(r, 2000));

        // 3. Check for Dashboard Element
        const dashboardCheck = await window.evaluate(() => {
            // Look for any Svelte element or specific text from the dashboard
            const leaf = app.workspace.getLeavesOfType('incremental-reader-dashboard')[0];
            return {
                foundLeaf: !!leaf,
                viewType: leaf?.view?.getViewType()
            };
        });
        console.log(`Dashboard Leaf Found: ${dashboardCheck.foundLeaf}`);

        await window.screenshot({ path: 'ui-test.png' });
        console.log('Screenshot saved to ui-test.png');

        await browser.close();
        process.exit(0);
    } catch (err) {
        console.error(err);
        process.exit(1);
    }
})();
