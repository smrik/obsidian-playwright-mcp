const { chromium } = require('playwright');

(async () => {
    const browser = await chromium.connectOverCDP('http://localhost:8315');
    const page = browser.contexts()[0].pages()[0];

    const logs = [];
    page.on('console', msg => logs.push({ type: msg.type(), text: msg.text() }));

    console.log('=== Complete Flow Test ===\n');

    // Step 1: Open dashboard
    console.log('1. Opening dashboard...');
    await page.evaluate(async () => {
        await app.commands.executeCommandById('obsidian-incremental-reader:open-dashboard');
    });
    await page.waitForTimeout(1000);

    // Step 2: Click the Jump In button (the > icon)
    console.log('2. Clicking Jump In...');
    const jumpClicked = await page.evaluate(() => {
        // Find buttons with SVG in the dashboard area
        const dashArea = document.querySelector('.workspace-leaf-content[data-type="incremental-reader-dashboard"]');
        if (!dashArea) {
            console.log('[TEST] Dashboard area not found');
            return false;
        }

        // Look for the play button (first icon button in action area)
        const actionBtns = dashArea.querySelectorAll('button');
        for (const btn of actionBtns) {
            // The Jump In button has a play/arrow SVG
            if (btn.querySelector('svg polygon') || btn.title?.includes('Jump')) {
                console.log('[TEST] Found Jump button');
                btn.click();
                return true;
            }
        }

        // Fallback: click first button with SVG that's not Done
        for (const btn of actionBtns) {
            if (btn.querySelector('svg') && !btn.title?.includes('Done')) {
                console.log('[TEST] Clicking first SVG button');
                btn.click();
                return true;
            }
        }

        return false;
    });
    console.log('   Jump clicked:', jumpClicked);

    await page.waitForTimeout(2500);

    // Step 3: Count open file leaves
    const afterJumpLeaves = await page.evaluate(() => {
        const fileLeaves = [];
        app.workspace.iterateAllLeaves(leaf => {
            if (leaf.view?.file) {
                fileLeaves.push(leaf.view.file.path);
            }
        });
        return fileLeaves;
    });
    console.log('3. Files open after Jump:', afterJumpLeaves);

    await page.screenshot({ path: 'screenshots/flow-after-jump.png' });

    if (afterJumpLeaves.length === 0) {
        console.log('\n⚠️ No files opened! Checking console...');
        logs.filter(l => l.type === 'error' || l.text.includes('chunk') || l.text.includes('open'))
            .forEach(l => console.log(`   [${l.type}] ${l.text}`));
    }

    // Step 4: Click Done button from toolbar (if files are open)
    if (afterJumpLeaves.length > 0) {
        console.log('4. Clicking Done from toolbar...');
        const doneClicked = await page.evaluate(() => {
            const btns = Array.from(document.querySelectorAll('button'));
            const doneBtn = btns.find(b => b.textContent?.trim() === 'Done');
            if (doneBtn) {
                console.log('[TEST] Clicking toolbar Done');
                doneBtn.click();
                return true;
            }
            return false;
        });
        console.log('   Done clicked:', doneClicked);

        await page.waitForTimeout(1500);

        // Check for FSRS modal
        const hasModal = await page.evaluate(() => !!document.querySelector('.modal-container'));
        console.log('   FSRS modal:', hasModal);

        if (hasModal) {
            // Click Good
            console.log('5. Clicking Good rating...');
            await page.evaluate(() => {
                const modalBtns = document.querySelectorAll('.modal button, .modal [role=button]');
                for (const btn of modalBtns) {
                    if (btn.textContent?.includes('Good')) {
                        btn.click();
                        return;
                    }
                }
            });
            await page.waitForTimeout(2000);

            // Check leaves after
            const afterDoneLeaves = await page.evaluate(() => {
                const fileLeaves = [];
                app.workspace.iterateAllLeaves(leaf => {
                    if (leaf.view?.file) {
                        fileLeaves.push(leaf.view.file.path);
                    }
                });
                return fileLeaves;
            });
            console.log('6. Files open after Done:', afterDoneLeaves);

            await page.screenshot({ path: 'screenshots/flow-after-done.png' });

            if (afterDoneLeaves.length < afterJumpLeaves.length) {
                console.log('\n✅ Files were closed!');
            } else {
                console.log('\n⚠️ Files NOT closed');
            }
        }
    }

    // Print relevant logs
    console.log('\n--- Console Logs ---');
    logs.filter(l =>
        l.text.includes('TEST') ||
        l.text.includes('ASM') ||
        l.text.includes('open') ||
        l.text.includes('chunk') ||
        l.type === 'error'
    ).slice(0, 20).forEach(l => console.log(`[${l.type}] ${l.text}`));

    await browser.close();
})();
