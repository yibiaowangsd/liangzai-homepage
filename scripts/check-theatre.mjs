import assert from 'node:assert/strict';

export async function checkTheatre(browser, base) {
  const context = await browser.newContext({ viewport: { width: 390, height: 844 }, hasTouch: true, reducedMotion: 'no-preference' });
  try {
    const page = await context.newPage();
    const house = page.locator('milk-playhouse');
    await page.goto(base);
    await page.getByRole('combobox', { name: '首页风格' }).selectOption('shakespeare');
    await house.locator('.scene h1').waitFor();
    await house.locator('[data-replay]').click();
    await house.locator('.curtain:not([hidden])').waitFor();
    assert.equal(await house.locator('.wing').count(), 2);
    assert.ok(await house.locator('.wing').first().evaluate(wing => wing.getAnimations().length));
    await house.locator('.curtain').waitFor({ state: 'hidden' });
    assert.equal(await house.locator('.scene').count(), 4);
    assert.equal(await house.locator('.players a').count(), 11);
    const isCurrent = n => house.locator(`[data-index="${n}"][aria-current="step"]`).waitFor();
    if (browser.browserType().name() === 'chromium') {
      const touch = await context.newCDPSession(page);
      const box = await house.locator('.plate').first().boundingBox();
      const y = Math.round(box.y + box.height / 2);
      await touch.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x: 335, y }] });
      for (const x of [295, 245, 185, 125, 55]) {
        await touch.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [{ x, y }] });
        await page.evaluate(() => new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve))));
      }
      await touch.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
      await isCurrent(1);
      await house.locator('[data-index="0"]').click();
      await isCurrent(0);
      await touch.detach();
    }
    for (const width of [320, 390, 768, 1440]) {
      await page.setViewportSize({ width, height: 844 });
      assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1), 'document fits ' + width);
    }
    await house.getByRole('button', { name: '下一幕', exact: true }).click();
    await isCurrent(1);
    assert.ok(await house.locator('.rail').evaluate(el => el.scrollLeft >= el.clientWidth - 2));
    await house.locator('.scene').nth(1).getByRole('link', { name: /进入密码实验室/ }).click();
    await page.locator('#kem-alice-public').waitFor({ state: 'attached' });
    await house.locator('.reading').waitFor();
    await page.locator('#kem-generate').click();
    const publicKey = page.locator('#kem-public');
    await page.waitForFunction(() => document.querySelector('#kem-public').value.length > 0);
    const generated = await publicKey.inputValue();
    await page.getByRole('button', { name: '打开显示设置' }).click();
    await page.locator('[data-theme-select="static"]').selectOption('paper');
    assert.equal(await publicKey.inputValue(), generated);
    await page.locator('[data-theme-select="static"]').selectOption('shakespeare');
    assert.equal(await publicKey.inputValue(), generated);
    await page.goto(base + '/about');
    await house.locator('.leaf-nav:not([hidden])').waitFor();
    await house.getByRole('button', { name: '下一页', exact: true }).click();
    assert.ok(await page.locator('[data-play-leaves]').evaluate(el => el.scrollLeft > 0));
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await page.goto(base + '/?style=shakespeare#macbeth');
    await isCurrent(3);
    await house.locator('[data-replay]').click();
    assert.equal(await house.locator('.curtain').isVisible(), false);
    await house.locator('.rail').focus();
    await page.keyboard.press('ArrowLeft');
    await isCurrent(2);
  } finally { await context.close(); }
}
