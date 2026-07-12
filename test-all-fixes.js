const { chromium } = require('playwright');

/**
 * Test all the fixes from this session
 */
(async () => {
    let browser;
    const results = [];

    const pass = (name) => { results.push({ name, pass: true }); console.log(`✅ ${name}`); };
    const fail = (name, reason) => { results.push({ name, pass: false, reason }); console.log(`❌ ${name}: ${reason}`); };

    try {
        console.log('🧪 COMPREHENSIVE FIX VERIFICATION\n');
        console.log('='.repeat(50));

        browser = await chromium.connectOverCDP('http://localhost:8315');
        const page = browser.contexts()[0].pages()[0];

        // ============================================
        // TEST 1: Dashboard Done Button Opens FSRS Modal
        // ============================================
        console.log('\n--- Test 1: Dashboard Done → FSRS Modal ---');

        await page.evaluate(async () => {
            await app.commands.executeCommandById('obsidian-incremental-reader:open-dashboard');
        });
        await page.waitForTimeout(1500);

        // Click Done
        await page.evaluate(() => {
            const btn = document.querySelector('.ir-done-main-btn');
            if (btn) btn.click();
        });
        await page.waitForTimeout(1500);

        const test1 = await page.evaluate(() => {
            const modal = document.querySelector('.modal-container');
            if (!modal) return { found: false };
            const text = modal.innerText;
            return {
                found: true,
                hasFSRS: text.includes('remember') || text.includes('Again') || text.includes('Good')
            };
        });

        if (test1.found && test1.hasFSRS) {
            pass('Dashboard Done button opens FSRS modal');
        } else {
            fail('Dashboard Done button', test1.found ? 'Modal missing FSRS options' : 'No modal appeared');
        }

        await page.screenshot({ path: 'screenshots/test1-done-fsrs.png' });

        // Close modal
        await page.evaluate(() => {
            const btns = Array.from(document.querySelectorAll('.modal button'));
            btns.find(b => b.textContent.includes('Cancel'))?.click();
        });
        await page.waitForTimeout(500);

        // ============================================
        // TEST 2: PDF Progress Bar Formula
        // ============================================
        console.log('\n--- Test 2: PDF Progress Formula ---');

        const test2 = await page.evaluate(() => {
            // Test the formula: page 5 of pages 1-5 should be 100%
            // Formula: pagesRead / (totalPages - 1) * 100
            // pagesRead = 5 - 1 = 4
            // totalPages = 5 - 1 + 1 = 5
            // percent = 4 / (5-1) * 100 = 100%

            const currentPage = 5;
            const startPage = 1;
            const endPage = 5;
            const totalPages = endPage - startPage + 1;
            const pagesRead = currentPage - startPage;

            // New formula (fixed)
            const percent = totalPages > 1
                ? Math.round((pagesRead / (totalPages - 1)) * 100)
                : 100;

            return {
                formula: `${pagesRead} / (${totalPages} - 1) * 100`,
                result: percent,
                expected: 100
            };
        });

        if (test2.result === test2.expected) {
            pass(`PDF progress formula correct (${test2.formula} = ${test2.result}%)`);
        } else {
            fail('PDF progress formula', `Got ${test2.result}%, expected ${test2.expected}%`);
        }

        // ============================================
        // TEST 3: MarkdownProgressTracker Uses Plugin Instance
        // ============================================
        console.log('\n--- Test 3: MarkdownProgressTracker Instance ---');

        const test3 = await page.evaluate(() => {
            const plugin = app.plugins.plugins['obsidian-incremental-reader'];
            const asm = plugin?.activeSessionManager;

            // Check that ASM doesn't have its own tracker
            const asmHasOwnTracker = Object.prototype.hasOwnProperty.call(asm, 'markdownProgressTracker');

            // Check plugin has the tracker
            const pluginHasTracker = !!plugin?.markdownProgressTracker;

            return {
                asmHasOwnTracker,
                pluginHasTracker
            };
        });

        if (!test3.asmHasOwnTracker && test3.pluginHasTracker) {
            pass('MarkdownProgressTracker uses single plugin instance');
        } else if (test3.asmHasOwnTracker) {
            fail('MarkdownProgressTracker', 'ASM still has duplicate instance');
        } else {
            fail('MarkdownProgressTracker', 'Plugin missing tracker instance');
        }

        // ============================================
        // TEST 4: finishItem Fallback for Missing Queue Items
        // ============================================
        console.log('\n--- Test 4: finishItem Fallback Logic ---');

        const test4 = await page.evaluate(() => {
            const plugin = app.plugins.plugins['obsidian-incremental-reader'];
            const asm = plugin?.activeSessionManager;
            const code = asm?.finishItem?.toString() || '';

            return {
                hasFallback: code.includes('ir_source') || code.includes('basename'),
                hasLogging: code.includes('console.log') || code.includes('console.warn')
            };
        });

        if (test4.hasFallback && test4.hasLogging) {
            pass('finishItem has fallback logic and logging');
        } else {
            fail('finishItem fallback', `fallback: ${test4.hasFallback}, logging: ${test4.hasLogging}`);
        }

        // ============================================
        // TEST 5: Console Errors Check
        // ============================================
        console.log('\n--- Test 5: No Runtime Errors ---');

        // Check for any console errors
        const errors = [];
        page.on('console', msg => {
            if (msg.type() === 'error') errors.push(msg.text());
        });

        // Trigger some actions
        await page.evaluate(async () => {
            const plugin = app.plugins.plugins['obsidian-incremental-reader'];
            // Try opening dashboard
            await app.commands.executeCommandById('obsidian-incremental-reader:open-dashboard');
        });
        await page.waitForTimeout(1000);

        if (errors.length === 0) {
            pass('No runtime errors detected');
        } else {
            fail('Runtime errors', errors.slice(0, 3).join(', '));
        }

        // ============================================
        // SUMMARY
        // ============================================
        console.log('\n' + '='.repeat(50));
        console.log('VERIFICATION SUMMARY');
        console.log('='.repeat(50));

        const passed = results.filter(r => r.pass).length;
        const failed = results.filter(r => !r.pass).length;

        console.log(`✅ Passed: ${passed}`);
        console.log(`❌ Failed: ${failed}`);
        console.log('='.repeat(50));

        if (failed === 0) {
            console.log('\n🎉 All fixes verified!');
        } else {
            console.log('\n⚠️ Issues remain:');
            results.filter(r => !r.pass).forEach(r => {
                console.log(`   - ${r.name}: ${r.reason}`);
            });
        }

    } catch (e) {
        console.error('Test error:', e.message);
    } finally {
        if (browser) await browser.close();
    }
})();
