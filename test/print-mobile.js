// Optional Playwright smoke test, only synthetic data on a temporary loopback server.
const { chromium } = require('playwright');
const fs = require('node:fs'),
  path = require('node:path'),
  assert = require('node:assert/strict');
const root = path.resolve(__dirname, '..');
const app = fs.mkdtempSync(path.join(root, '.test-mobile-'));
process.env.DEX_PRINT_PACKAGES ||= path.join(root, '.printer/packages');
for (const name of [
  'lib',
  'routes',
  'public',
  'server.js',
  'db.js',
  'package.json',
])
  fs.cpSync(path.join(root, name), path.join(app, name), { recursive: true });
// Remove the bridge from the disposable installation before mounting routes.
fs.unlinkSync(path.join(app, 'lib/printer/cups.py'));
const sent = [];
require(path.join(app, 'lib/printer/worker.js')).bridge = async (t) => {
  if (t.op === 'status') return { state: 'Ready', driver: 'Virtual printer' };
  if (t.op === 'send') {
    sent.push(path.basename(t.file));
    return { id: sent.length, uuid: 'stub-' + sent.length };
  }
  return { state: 'spooled' };
};
const server = require(path.join(app, 'server.js')).listen(
  0,
  '127.0.0.1',
  async () => {
    let browser;
    try {
      browser = await chromium.launch();
      const page = await browser.newPage({
        viewport: { width: 393, height: 852 },
        isMobile: true,
        hasTouch: true,
      });
      page.on('pageerror', (e) => console.error(e));
      const url = 'http://127.0.0.1:' + server.address().port;
      await page.request.post(url + '/auth/setup', {
        data: { password: require('node:crypto').randomUUID() },
      });
      await page.request.put(url + '/api/settings', {
        data: { airdropMaxUsageGB: 10, airdropAutoCopy: false },
      });
      const resp = await page.request.post(url + '/api/airdrop/upload', {
        multipart: {
          files: {
            name: 'sample.txt',
            mimeType: 'text/plain',
            buffer: Buffer.from('DEX Labs sample document'),
          },
        },
      });
      const { added } = await resp.json();
      await page.goto(url + '/#/airdrop');
      await page.locator('.drop-print').first().click();
      await page.locator('.pr .presets').waitFor();
      assert.ok(
        await page.evaluate(
          () => document.documentElement.scrollWidth <= innerWidth,
        ),
      );
      if (process.env.UI_ONLY) return;
      await page
        .getByText('Remove', { exact: true })
        .first()
        .waitFor({ timeout: 90000 });
      await page.request.delete(url + '/api/airdrop/files/' + added[0].id);
      await page.getByText('Light Novel', { exact: true }).click();
      await page.getByText('Build A4 preview').click();
      await page.locator('#stage img').waitFor({ timeout: 90000 });
      await page.locator('#stage img').evaluate((el) => el.decode());
      assert.ok(
        await page.evaluate(
          () => document.documentElement.scrollWidth <= innerWidth,
        ),
      );
      await page
        .locator('#thumbs img')
        .first()
        .evaluate((el) => el.decode());
      if (process.env.KEEP_PRINT_SAMPLE)
        await page.screenshot({
          path: process.env.KEEP_PRINT_SAMPLE + '/mobile.png',
          fullPage: true,
        });
      assert.equal(await page.locator('[name=n]').inputValue(), '2');
      assert.equal(await page.locator('[name=duplex]').inputValue(), 'Short');
      assert.ok(!(await page.locator('[name=booklet]').isChecked()));
      assert.ok(await page.locator('[name=novel]').isChecked());
      assert.equal(await page.locator('[data-act=print]').count(), 0);
      await page.locator('#estimate [data-act=setup]').click();
      await page.locator('[data-act=test]').click();
      await page.locator('#cal-proof img').last().waitFor({ timeout: 90000 });
      await page
        .locator('#cal-proof img')
        .evaluateAll((els) => Promise.all(els.map((el) => el.decode())));
      page.on('dialog', (dialog) => dialog.accept());
      await page.locator('[data-act=testprint]').click();
      await page.locator('#cal-confirm button').waitFor();
      assert.deepEqual(sent, ['front.pdf']);
      await page.locator('#cal-confirm button').click();
      await page.locator('#stack').selectOption('B');
      await page.locator('#invert').selectOption('Upright');
      await page.locator('[data-act=learn]').click();
      await page.locator('#cal-read').waitFor({ state: 'hidden' });
      assert.deepEqual(sent, ['front.pdf', 'back.pdf']);
      await page.locator('[data-act=layout]').click();
      await page.locator('[data-act=print]').waitFor({ timeout: 90000 });
      await page.locator('#stage img').evaluate((el) => el.decode());
      await page
        .locator('#thumbs img')
        .evaluateAll((els) => Promise.all(els.map((el) => el.decode())));
      await page.setViewportSize({ width: 1380, height: 900 });
      assert.ok(
        await page.evaluate(
          () => document.documentElement.scrollWidth <= innerWidth,
        ),
      );
      await page.getByRole('button', { name: 'Print odd A4 sides' }).click();
      await page.getByRole('button', { name: 'Print even A4 sides' }).waitFor();
      assert.deepEqual(sent, ['front.pdf', 'back.pdf', 'front.pdf']);
      await page.getByRole('button', { name: 'Print even A4 sides' }).click();
      await page
        .locator('#jobs article')
        .filter({ hasText: 'CUPS completed' })
        .nth(1)
        .waitFor();
      assert.deepEqual(sent, [
        'front.pdf',
        'back.pdf',
        'front.pdf',
        'back.pdf',
      ]);
      assert.deepEqual(fs.readdirSync(path.join(app, 'data/private/printer')), [
        'queue.json',
      ]);
      console.log('Passed AirDrop handoff, mobile and desktop preview');
    } catch (e) {
      console.error(e);
      process.exitCode = 1;
    } finally {
      await browser?.close();
      server.closeAllConnections();
      server.close();
      fs.rmSync(app, { recursive: true, force: true });
    }
  },
);
