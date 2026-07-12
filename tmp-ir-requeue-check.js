const { chromium } = require('playwright');
(async () => {
  const browser = await chromium.connectOverCDP('http://127.0.0.1:8316');
  const page = browser.contexts()[0].pages()[0];
  const res = await page.evaluate(() => {
    const p = app.plugins.plugins['obsidian-incremental-reader'];
    if (!p) return { loaded: false };
    const fn = p.activeSessionManager?.handleDoneAction?.toString?.() || '';
    const modal = (app.plugins.plugins['obsidian-incremental-reader']?.activeSessionManager && true) ? true : false;
    return {
      loaded: true,
      hasRequeueCase: fn.includes("case 'requeue'"),
      noRepeatCase: !fn.includes("case 'repeat'"),
      hasDoneModalClass: !!document.querySelector('.ir-done-modal')
    };
  });
  console.log(JSON.stringify(res));
  await browser.close();
})();
