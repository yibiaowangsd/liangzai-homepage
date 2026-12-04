import assert from 'node:assert/strict';

export async function checkSitePixels(browser, base) {
  const context = await browser.newContext({ viewport: { width: 390, height: 844 }, reducedMotion: 'reduce' });
  try {
    await context.addCookies([{ name: 'liangzai-home-pixel', value: '1', url: base }]);
    const page = await context.newPage();
    const styles = page.getByRole('combobox', { name: '首页风格' });
    const toggle = page.getByRole('button', { name: '像素风', exact: true });
    async function pressed(expected) {
      if (new URL(page.url()).pathname === '/') {
        await styles.waitFor();
        assert.equal(await styles.inputValue() === 'pixel', expected);
      } else {
        await page.locator('[data-pixel-toggle][aria-pressed="' + expected + '"]').waitFor();
      }
      assert.equal(await page.locator('html').getAttribute('data-pixel'), expected ? 'on' : 'off');
    }
    await page.goto(base + '/');
    await pressed(true);
    await page.getByRole('link', { name: /读今天的简报/ }).click();
    await page.waitForURL(base + '/news');
    await pressed(true);
    await page.locator('.pixel-panorama').waitFor();
    assert.match(await page.locator('.pixel-panorama').evaluate(el => getComputedStyle(el).backgroundImage), /wire\.webp/);
    await page.goto(base + '/naiwa-certificate');
    const nickname = page.getByPlaceholder('例如，奶瓶守护员');
    await nickname.fill('奶家像素邮局');
    await toggle.click();
    await pressed(false);
    assert.equal(await nickname.inputValue(), '奶家像素邮局');
    await toggle.click();
    await pressed(true);
    const other = await context.newPage();
    await other.goto(base + '/milk-family/nai-chen');
    const portrait = other.locator('.mf-portrait img');
    assert.match(await portrait.evaluate(el => getComputedStyle(el).content), /home-pixels\/nai-chen\.png/);
    await page.goto(base + '/pqc-practice/index.html');
    await pressed(true);
    await page.locator('#kem-generate').click();
    await page.waitForFunction(() => document.querySelector('#kem-public')?.value.length > 0);
    const key = await page.locator('#kem-public').inputValue();
    assert.ok(key.length > 0);
    await toggle.click();
    await pressed(false);
    await other.locator('[data-pixel-toggle][aria-pressed="false"]').waitFor();
    assert.equal(await page.locator('#kem-public').inputValue(), key);
    await page.goto(base + '/pqc-practice/audit.html?style=pixel');
    await pressed(true);
    await page.getByRole('button', { name: '打开显示设置' }).click();
    await page.locator('[data-theme-select="static"]').selectOption('midnight');
    await pressed(true);
    await page.reload();
    await pressed(true);
    assert.equal(await page.locator('html').getAttribute('data-theme'), 'midnight');
    await page.goto(base + '/?style=shakespeare');
    await pressed(false);
    await styles.selectOption('pixel');
    await pressed(true);
    assert.equal(await page.locator('.curtain').count(), 0);
    await page.goto(base + '/?style=pixel');
    await styles.selectOption('original');
    await pressed(false);
    await page.reload();
    await pressed(false);
  } finally { await context.close(); }
}
