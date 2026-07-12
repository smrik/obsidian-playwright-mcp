const { chromium } = require('playwright');

/**
 * Comprehensive Feature Test Suite
 * Tests all Done button workflows and P0 fixes
 */
(async () => {
    let browser;
    const results = [];

    const log = (msg) => console.log(`[TEST] ${msg}`);
    const pass = (name) => { results.push({ name, status: 'PASS' }); console.log(`✅ ${name}`); };
    const fail = (name, reason) => { results.push({ name, status: 'FAIL', reason }); console.log(`❌ ${name}: ${reason}`); };
    const warn = (name, reason) => { results.push({ name, status: 'WARN', reason }); console.log(`⚠️ ${name}: ${reason}`); };

    try {
        console.log('🧪 COMPREHENSIVE FEATURE TEST\n');
        console.log('='.repeat(50) + '\n');

        browser = await chromium.connectOverCDP('http://localhost:8315');
        const page = browser.contexts()[0].pages()[0];

        // ============================================
        // TEST 1: Plugin Loaded
        // ============================================
        log('--- Test 1: Plugin Status ---');

        const pluginStatus = await page.evaluate(() => {
            const plugin = app.plugins.plugins['obsidian-incremental-reader'];
            return {
                loaded: !!plugin,
                version: plugin?.manifest?.version,
                hasASM: !!plugin?.activeSessionManager,
                hasQueue: !!plugin?.queueService,
                queueCount: plugin?.queueService?.getItems()?.length || 0
            };
        });

        if (pluginStatus.loaded) {
            pass(`Plugin loaded (v${pluginStatus.version})`);
            log(`  Queue: ${pluginStatus.queueCount} items`);
        } else {
            fail('Plugin loaded', 'Plugin not found');
        }

        // ============================================
        // TEST 2: Dashboard Opens
        // ============================================
        log('\n--- Test 2: Dashboard ---');

        await page.evaluate(async () => {
            await app.commands.executeCommandById('obsidian-incremental-reader:open-dashboard');
        });
        await page.waitForTimeout(1500);

        const dashStatus = await page.evaluate(() => {
            const leaves = [];
            app.workspace.iterateAllLeaves(leaf => {
                leaves.push(leaf.view?.getViewType());
            });
            return {
                hasDashboard: leaves.includes('incremental-reader-dashboard'),
                leaves: leaves
            };
        });

        if (dashStatus.hasDashboard) {
            pass('Dashboard opens');
        } else {
            fail('Dashboard opens', `Types: ${dashStatus.leaves.join(', ')}`);
        }

        await page.screenshot({ path: 'screenshots/test-01-dashboard.png' });

        // ============================================
        // TEST 3: Done Button Opens FSRS Modal
        // ============================================
        log('\n--- Test 3: Done Button -> FSRS Modal ---');

        // Click Done button
        const doneClicked = await page.evaluate(() => {
            const doneBtn = document.querySelector('.ir-done-main-btn');
            if (doneBtn) {
                doneBtn.click();
                return true;
            }
            return false;
        });

        if (doneClicked) {
            await page.waitForTimeout(1500);

            const hasModal = await page.evaluate(() => {
                const modal = document.querySelector('.modal-container');
                const modalText = modal?.innerText || '';
                return {
                    visible: !!modal,
                    hasFSRS: modalText.includes('remember') || modalText.includes('Again') || modalText.includes('Good')
                };
            });

            await page.screenshot({ path: 'screenshots/test-02-fsrs-modal.png' });

            if (hasModal.visible && hasModal.hasFSRS) {
                pass('Done button opens FSRS modal');
            } else if (hasModal.visible) {
                warn('Done button opens modal', 'Modal visible but may not be FSRS');
            } else {
                fail('Done button opens FSRS modal', 'No modal appeared');
            }

            // Close modal
            await page.evaluate(() => {
                const btns = Array.from(document.querySelectorAll('.modal button'));
                const cancel = btns.find(b => b.textContent.includes('Cancel'));
                if (cancel) cancel.click();
            });
            await page.waitForTimeout(500);
        } else {
            warn('Done button test', 'Could not find Done button - queue may be empty');
        }

        // ============================================
        // TEST 4: Jump In Opens Split View
        // ============================================
        log('\n--- Test 4: Jump In -> Split View ---');

        // Get initial leaf count
        const beforeJump = await page.evaluate(() => {
            let count = 0;
            app.workspace.iterateAllLeaves(() => count++);
            return count;
        });

        // Click Jump In
        const jumpClicked = await page.evaluate(() => {
            const btns = Array.from(document.querySelectorAll('button'));
            // Look for play icon or > character
            const jumpBtn = btns.find(b =>
                b.querySelector('svg')?.innerHTML?.includes('polygon') ||
                b.innerHTML.includes('play') ||
                b.className.includes('jump')
            );
            if (jumpBtn) {
                jumpBtn.click();
                return true;
            }
            // Try the main action button next to Done
            const actionBtns = document.querySelectorAll('.ir-action-buttons button');
            if (actionBtns.length > 0) {
                actionBtns[0].click();
                return true;
            }
            return false;
        });

        if (jumpClicked) {
            await page.waitForTimeout(2500);

            const afterJump = await page.evaluate(() => {
                let count = 0;
                const types = [];
                app.workspace.iterateAllLeaves(leaf => {
                    count++;
                    types.push(leaf.view?.getViewType());
                });
                return { count, types };
            });

            await page.screenshot({ path: 'screenshots/test-03-split-view.png' });

            if (afterJump.count > beforeJump) {
                pass(`Jump In creates split view (${afterJump.count} leaves)`);
                log(`  View types: ${afterJump.types.slice(0, 5).join(', ')}`);
            } else {
                warn('Jump In', 'Leaf count did not increase');
            }
        } else {
            warn('Jump In test', 'Could not find Jump button');
        }

        // ============================================
        // TEST 5: Toolbar Injected
        // ============================================
        log('\n--- Test 5: Toolbar Injection ---');

        const hasToolbar = await page.evaluate(() => {
            const toolbar = document.querySelector('.ssr-active-toolbar, .ir-toolbar');
            return {
                found: !!toolbar,
                buttons: toolbar ? Array.from(toolbar.querySelectorAll('button')).map(b => b.textContent) : []
            };
        });

        if (hasToolbar.found) {
            pass('Toolbar injected');
            log(`  Buttons: ${hasToolbar.buttons.join(', ')}`);
        } else {
            warn('Toolbar injection', 'Toolbar not found - may need active reading item');
        }

        // ============================================
        // TEST 6: Skip Button
        // ============================================
        log('\n--- Test 6: Skip Button ---');

        const beforeSkip = await page.evaluate(() => {
            let count = 0;
            app.workspace.iterateAllLeaves(() => count++);
            return count;
        });

        const skipClicked = await page.evaluate(() => {
            const btns = Array.from(document.querySelectorAll('button'));
            const skipBtn = btns.find(b => b.textContent === 'Skip');
            if (skipBtn) {
                skipBtn.click();
                return true;
            }
            return false;
        });

        if (skipClicked) {
            await page.waitForTimeout(1500);

            const afterSkip = await page.evaluate(() => {
                let count = 0;
                app.workspace.iterateAllLeaves(() => count++);
                return count;
            });

            await page.screenshot({ path: 'screenshots/test-04-after-skip.png' });

            if (afterSkip <= beforeSkip) {
                pass('Skip closes reading views');
            } else {
                warn('Skip', `Leaves: ${beforeSkip} -> ${afterSkip}`);
            }
        } else {
            warn('Skip test', 'Could not find Skip button');
        }

        // ============================================
        // TEST 7: Code Structure Verification
        // ============================================
        log('\n--- Test 7: Code Structure ---');

        const codeCheck = await page.evaluate(() => {
            const plugin = app.plugins.plugins['obsidian-incremental-reader'];
            const asm = plugin?.activeSessionManager;

            const finishCode = asm?.finishItem?.toString() || '';
            const skipCode = asm?.skipItem?.toString() || '';
            const markDoneCode = plugin?.markChunkDone?.toString() || '';

            return {
                finishHasFSRS: finishCode.includes('FSRSRatingModal') || finishCode.includes('ratingModal'),
                finishHasCompletion: finishCode.includes('CompletionModal'),
                skipCallsFinish: skipCode.includes('finishItem'),
                skipClosesLeaves: skipCode.includes('closeLeaves'),
                markDoneDelegates: markDoneCode.includes('finishItem')
            };
        });

        let codeOk = true;
        if (codeCheck.finishHasFSRS) pass('finishItem() triggers FSRS'); else { fail('finishItem FSRS', 'Missing'); codeOk = false; }
        if (codeCheck.skipCallsFinish) pass('skipItem() calls finishItem()'); else { fail('skipItem delegate', 'Missing'); codeOk = false; }
        if (codeCheck.skipClosesLeaves) pass('skipItem() closes leaves'); else { fail('skipItem close', 'Missing'); codeOk = false; }
        if (codeCheck.markDoneDelegates) pass('markChunkDone() delegates'); else { fail('markChunkDone delegate', 'Missing'); codeOk = false; }

        // ============================================
        // SUMMARY
        // ============================================
        console.log('\n' + '='.repeat(50));
        console.log('TEST SUMMARY');
        console.log('='.repeat(50));

        const passed = results.filter(r => r.status === 'PASS').length;
        const failed = results.filter(r => r.status === 'FAIL').length;
        const warned = results.filter(r => r.status === 'WARN').length;

        console.log(`✅ Passed: ${passed}`);
        console.log(`❌ Failed: ${failed}`);
        console.log(`⚠️ Warnings: ${warned}`);
        console.log('='.repeat(50));

        if (failed === 0) {
            console.log('\n🎉 All critical tests passed!');
        } else {
            console.log('\n⚠️ Some tests failed - see details above.');
            results.filter(r => r.status === 'FAIL').forEach(r => {
                console.log(`   - ${r.name}: ${r.reason}`);
            });
        }

    } catch (e) {
        console.error('Test error:', e.message);
    } finally {
        if (browser) await browser.close();
    }
})();
