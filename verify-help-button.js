const { chromium } = require('playwright');

(async () => {
    try {
        const browser = await chromium.connectOverCDP('http://localhost:8315');
        const window = browser.contexts()[0].pages()[0];

        console.log('Opening AutoStartTest.md...');

        await window.evaluate(async () => {
            const file = app.vault.getAbstractFileByPath('AutoStartTest.md');
            if (file) {
                await app.workspace.getLeaf(false).openFile(file);
            } else {
                console.error('File not found!');
            }
        });

        // Wait for injection
        console.log('Waiting for toolbar injection...');
        await new Promise(r => setTimeout(r, 2000));

        // Check for Toolbar and Help Button
        const uiCheck = await window.evaluate(() => {
            const toolbar = document.querySelector('.ssr-active-toolbar');
            const helpBtn = document.querySelector('.ssr-toolbar-controls button[title="Help & Shortcuts"]');
            return {
                hasToolbar: !!toolbar,
                hasHelpBtn: !!helpBtn,
                toolbarText: toolbar ? toolbar.innerText : ''
            };
        });

        console.log(`Toolbar Found: ${uiCheck.hasToolbar}`);
        console.log(`Help Button Found: ${uiCheck.hasHelpBtn}`);

        if (uiCheck.hasHelpBtn) {
            // Try clicking it!
            console.log('Clicking Help Button...');
            await window.evaluate(() => {
                const btn = document.querySelector('.ssr-toolbar-controls button[title="Help & Shortcuts"]');
                btn.click();
            });

            // Wait for menu
            await new Promise(r => setTimeout(r, 500));

            // Check for menu
            const menuCheck = await window.evaluate(() => {
                const menu = document.querySelector('.menu');
                return !!menu;
            });
            console.log(`Menu Appeared: ${menuCheck}`);
        }

        await window.screenshot({ path: 'help-btn-test.png' });
        console.log('Screenshot saved.');

        await browser.close();
        process.exit(0);
    } catch (err) {
        console.error(err);
        process.exit(1);
    }
})();
