import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { chromium } from 'playwright';

// Optional integration run against the local static assets. No network access is needed.
test('binary signing, case download, replay and invalidation in Chromium', { skip: !process.env.CHROMIUM_PATH }, async () => {
  const browser = await chromium.launch({ executablePath: process.env.CHROMIUM_PATH });
  const errors = [];
  try {
    const page = await browser.newPage({ viewport: { width: 360, height: 780 } });
    page.setDefaultTimeout(6000);
    page.on('pageerror', error => errors.push(error.message));
    await page.route('**/*', async route => {
      const url = new URL(route.request().url());
      if (url.origin !== 'https://lab.test' || route.request().method() !== 'GET' ||
          !/^\/(pqc-practice|assets)\/[\w./-]+$/.test(url.pathname)) {
        errors.push('unexpected request: ' + url.pathname);
        await route.abort();
        return;
      }
      const path = new URL('../public' + url.pathname, import.meta.url);
      const mime = { html: 'text/html', js: 'text/javascript', mjs: 'text/javascript', wasm: 'application/wasm', css: 'text/css', svg: 'image/svg+xml' };
      await route.fulfill({ body: await readFile(path), contentType: mime[url.pathname.split('.').at(-1)] });
    });
    await page.goto('https://lab.test/pqc-practice/index.html?algorithm=ml-dsa&variant=65#replay');
    await page.click('#sig-generate');
    await page.click('#sig-send-public');
    await page.setInputFiles('#sign-file', { name: 'message.bin', mimeType: 'application/octet-stream', buffer: Buffer.from([0, 255, 13, 10]) });
    await page.waitForFunction(() => document.querySelector('#sign-message').value === '00ff0d0a');
    await page.click('#sign-button');
    await page.click('#sig-send-result');
    assert.equal(await page.inputValue('#verify-format'), 'hex');
    await page.click('#verify-button');
    await page.waitForSelector('#replay-export:enabled');
    const [download] = await Promise.all([page.waitForEvent('download'), page.click('#replay-export')]);
    const saved = JSON.parse(await readFile(await download.path(), 'utf8'));
    assert.equal(saved.messageHex, '00ff0d0a');
    assert.equal(saved.expectedValid, true);
    assert.ok(!Object.hasOwn(saved, 'privateKey'));
    await page.fill('#verify-message', '00ff0d0b');
    assert.equal(await page.textContent('#replay-status'), '');
    assert.equal(await page.textContent('#signature-verdict-title'), '等待验证');
    assert.ok(await page.isDisabled('#replay-export'));
    await page.click('#clear-all');
    const replay = async sample => {
      await page.setInputFiles('#replay-file', { name: 'case.json', mimeType: 'application/json', buffer: Buffer.from(JSON.stringify(sample)) });
      await page.waitForSelector('#replay-status:not(:empty)');
    };
    await replay(saved);
    assert.match(await page.textContent('#replay-status'), /符合预期.*实测验签通过/);
    assert.equal(await page.inputValue('#sig-private'), '');
    await replay({ ...saved, messageHex: '00ff0d0b' });
    assert.match(await page.textContent('#replay-status'), /与预期不符.*实测验签失败/);
    await replay({ ...saved, privateKey: 'must be rejected' });
    assert.ok(await page.isDisabled('#replay-export'));
    assert.equal(await page.textContent('#signature-verdict-title'), '等待验证');
    assert.match(await page.textContent('#replay-status'), /字段不匹配/);
    await replay(saved);
    await page.setInputFiles('#verify-file', { name: 'second.bin', mimeType: 'application/octet-stream', buffer: Buffer.from([255]) });
    await page.waitForFunction(() => document.querySelector('#verify-message').value === 'ff');
    assert.equal(await page.textContent('#replay-status'), '');
    assert.ok(await page.isDisabled('#replay-export'));
    await page.fill('#verify-message', 'ff0');
    assert.ok(await page.isDisabled('#verify-button'));
    assert.equal(await page.getAttribute('#verify-message', 'aria-invalid'), 'true');
    await page.fill('#verify-message', 'ff01');
    await page.click('#verify-button');
    await page.waitForSelector('#replay-export:enabled');
    assert.match(await page.textContent('#replay-status'), /本次验签失败/);
    await page.selectOption('#variant', '44');
    await page.waitForSelector('#replay-import:enabled');
    assert.equal(await page.textContent('#replay-status'), '');
    assert.ok(await page.isDisabled('#replay-export'));
    await replay(saved);
    assert.match(await page.textContent('#replay-status'), /请先切换到 ML-DSA-65/);
    assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
    await page.setViewportSize({ width: 1280, height: 780 });
    assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
    assert.deepEqual(errors, []);
  } finally { await browser.close(); }
});
