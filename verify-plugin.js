const { chromium } = require('playwright');

(async () => {
    try {
        console.log('Connecting to Obsidian...');
        const browser = await chromium.connectOverCDP('http://localhost:8315');
        const window = browser.contexts()[0].pages()[0];

        console.log('Connected to:', await window.title());

        // 1. Check if plugin is enabled
        const pluginStatus = await window.evaluate(() => {
            const id = 'obsidian-incremental-reader';
            const isEnabled = app.plugins.enabledPlugins.has(id);
            const isLoaded = app.plugins.plugins[id] !== undefined;
            return { isEnabled, isLoaded };
        });

        console.log(`Plugin Status: Enabled=${pluginStatus.isEnabled}, Loaded=${pluginStatus.isLoaded}`);

        if (pluginStatus.isLoaded) {
            // 2. Check settings
            const settings = await window.evaluate(() => {
                const plugin = app.plugins.plugins['obsidian-incremental-reader'];
                // Access store value if possible, or just check if plugin instance exists
                return !!plugin;
            });
            console.log('Plugin instance found:', settings);
        }

        // 3. Take screenshot
        await window.screenshot({ path: 'verify-plugin.png' });
        console.log('Screenshot saved to verify-plugin.png');

        await browser.close();
        process.exit(0);
    } catch (err) {
        console.error('Error:', err);
        process.exit(1);
    }
})();
