const { chromium } = require('playwright');

(async () => {
  console.log('Make sure Obsidian is running with: --remote-debugging-port=8315');
  console.log('Connecting to Obsidian...');

  // Connect to the already-running Obsidian
  const browser = await chromium.connectOverCDP('http://localhost:8315');
  
  // Get all contexts (Obsidian windows)
  const contexts = browser.contexts();
  console.log(`Found ${contexts.length} context(s)`);
  
  // Get the first page (main Obsidian window)
  const pages = contexts[0].pages();
  const window = pages[0];
  
  console.log('Window title:', await window.title());

  // Take a screenshot
  await window.screenshot({ path: 'obsidian-screenshot.png' });
  console.log('Screenshot saved!');

  // Capture console logs
  window.on('console', msg => {
    console.log('OBSIDIAN CONSOLE:', msg.text());
  });

  // Execute code in Obsidian
  const vaultName = await window.evaluate(() => {
    return app?.vault?.getName() || 'Unknown';
  });
  console.log('Vault name:', vaultName);

  // Don't close - keep connection open
  console.log('Connected! Press Ctrl+C to exit.');
  
  // Keep the script running
  await new Promise(() => {});
})();
