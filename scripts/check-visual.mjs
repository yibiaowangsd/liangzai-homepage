import assert from 'node:assert/strict';
import { expect } from 'playwright/test';

// Run against the same local Worker and network guard as the project journeys.
export async function checkVisual(page, base, output, name) {
  const stage = page.locator('.visual-stage');
  const range = page.locator('.visual-seek');
  const jump = async id => {
    await page.locator('.visual-timeline a[href$="=' + id + '"]').click();
    await expect(stage).toHaveAttribute('data-chapter', id);
    await expect(stage).toHaveAttribute('data-step', '0');
    assert.equal(new URL(page.url()).searchParams.get('chapter'), id);
  };
  const shot = async label => {
    if (!output) return;
    await page.evaluate(() => document.activeElement.blur());
    await page.screenshot({ path: output + '/' + name + '-visual-' + label + '.png' });
  };
  try {
    await page.goto(base + '/visual?chapter=caesar', { waitUntil: 'networkidle' });
    await expect(stage).toHaveAttribute('data-chapter', 'caesar');
    const ids = await page.locator('.visual-timeline a').evaluateAll(nodes =>
      nodes.map(link => new URL(link.href).searchParams.get('chapter')));
    assert.equal(new Set(ids).size, 12);
    for (const width of [320, 1440]) {
      await page.setViewportSize({ width, height: width === 320 ? 568 : 975 });
      let frames = 0;
      for (const id of ids) {
        await jump(id);
        const max = Number(await range.getAttribute('max'));
        await range.focus();
        for (let step = 0; step <= max; step++) {
          if (step) await page.keyboard.press('ArrowRight');
          await expect(stage).toHaveAttribute('data-step', String(step));
          const valid = await page.evaluate(() => {
            const root = document.documentElement;
            const drawing = document.querySelector('.visual-drawing');
            return root.scrollWidth <= root.clientWidth + 1 && drawing.clientHeight > 100 &&
              !/NaN|undefined/.test(drawing.textContent) && document.querySelector('.visual-step').textContent.trim();
          });
          assert.ok(valid, [width, id, step].join(' '));
          if (width === 1440 && ((id === 'caesar' && step === 3) || (id === 'curve' && step === 4))) {
            await page.evaluate(() => window.scrollTo(0, 0));
            await shot(id);
          }
          frames++;
        }
      }
      assert.equal(frames, 75);
    }

    await page.locator('.pk-variants select').selectOption('1024');
    await expect(stage.locator('.pk-variants a')).toHaveAttribute('href', /variant=1024/);
    const notes = page.locator('.math-notes');
    for (const id of ['rsa', 'aes', 'kem']) {
      await jump(id);
      await notes.locator('summary').click();
      if (id === 'rsa') {
        await expect(notes.locator('output')).toContainText('= 40');
        await notes.getByLabel('划掉 5 的倍数').uncheck();
        await expect(notes.locator('output')).toContainText('= 50');
      } else if (id === 'aes') {
        await expect(notes.locator('output')).toContainText('= 03');
        await notes.getByRole('button', { name: '第 1 位' }).click();
        await expect(notes.locator('output')).toContainText('= 18');
      } else {
        await expect(notes.locator('output')).toContainText('≡ 12');
        await notes.getByRole('button', { name: '再乘一次 x' }).click();
        await expect(notes.locator('output')).toContainText('≡ 16');
      }
      await page.setViewportSize({ width: 320, height: 568 });
      assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= 320), id);
      await page.setViewportSize({ width: 1440, height: 975 });
    }
    await jump('signature');
    await stage.locator('input[type=text]').fill('周六下午见');
    await range.press('End');
    await expect(stage.locator('.lesson-bytes')).toContainText('核对通过');
    await page.goBack();
    await expect(stage).toHaveAttribute('data-chapter', 'kem');
    await jump('curve');
    await page.locator('.lesson-adjust select').selectOption('1');
    await range.press('End');
    await expect(stage.locator('.lesson-foot')).toContainText('R (3, 5)');

    await page.setViewportSize({ width: 390, height: 844 });
    await jump('caesar');
    await stage.getByRole('button', { name: '下一步' }).click();
    await expect(stage).toHaveAttribute('data-step', '1');
    await stage.getByRole('button', { name: '上一步' }).click();
    await stage.locator('.visual-play').click();
    await expect(stage.locator('.visual-play')).toHaveText('暂停');
    await stage.locator('.lesson-adjust select').selectOption('Y');
    await expect(stage.locator('.visual-play')).toHaveText('播放');
    await range.press('End');
    await expect(stage.locator('.lesson-sum')).toHaveText('YOUTH → BRXWK');
    await shot('mobile');
    await stage.locator('.visual-play').click();
    await expect(stage).toHaveAttribute('data-step', '0');
    await stage.locator('.visual-play').click();
    await range.press('End');
    await range.press('ArrowLeft');
    await page.locator('.visual-options select').selectOption('2');
    await stage.getByRole('checkbox').check();
    await stage.locator('.visual-play').click();
    await expect(stage).toHaveAttribute('data-chapter', 'vigenere', { timeout: 8000 });
    await stage.locator('.visual-play').click();
    await expect(stage.locator('.visual-play')).toHaveText('播放');
    console.log(name, '12 chapters, 75 frames at two widths, playback, presets and native signing passed');
  } finally {
    await page.context().close();
  }
}
