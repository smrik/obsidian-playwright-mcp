const { chromium } = require('playwright');

(async () => {
    try {
        const browser = await chromium.connectOverCDP('http://localhost:8315');
        const window = browser.contexts()[0].pages()[0];

        // Capture logging
        window.on('console', msg => console.log('REMOTE:', msg.text()));

        console.log('Opening AutoStartTest.md...');
        await window.evaluate(async () => {
            const file = app.vault.getAbstractFileByPath('AutoStartTest.md');
            await app.workspace.getLeaf(false).openFile(file);
        });

        await new Promise(r => setTimeout(r, 1000));

        // Inspect State
        const state = await window.evaluate(() => {
            const plugin = app.plugins.plugins['obsidian-incremental-reader'];
            const view = app.workspace.activeLeaf.view;
            const fm = app.metadataCache.getFileCache(view.file)?.frontmatter;

            // Manual trigger to test
            if (plugin) {
                console.log("Manually triggering checkAndInject...");
                plugin.activeSessionManager.checkAndInject(view);
            }

            return {
                pluginOk: !!plugin,
                filePath: view.file.path,
                frontmatter: fm
            };
        });
        console.log('State:', state);

        await new Promise(r => setTimeout(r, 2000));

        // Check UI again
        const hasToolbar = await window.evaluate(() => !!document.querySelector('.ssr-active-toolbar'));
        console.log(`Toolbar Visible: ${hasToolbar}`);

        await browser.close();
        process.exit(0);
    } catch (err) {
        console.error(err);
        process.exit(1);
    }
})();
