import assert from 'node:assert/strict';
import { expect } from 'playwright/test';

// Use the production Worker with the same offline request guard as the lab.
export async function checkVisual(page, base, output, name) {
  const stage = page.locator('.visual-stage');
  const work = page.locator('.visual-hands');
  const button = text => stage.getByRole('button', { name: text, exact: true });
  const jump = async id => {
    await page.locator('.visual-timeline a[href$="=' + id + '"]').click();
    await expect(stage).toHaveAttribute('data-chapter', id);
    await expect(work).toBeVisible();
    assert.equal(new URL(page.url()).searchParams.get('chapter'), id);
  };
  const guide = async () => {
    await button('分步讲解').click();
    await expect(page.locator('.visual-guide')).toBeVisible();
  };
  const fit = async label => {
    const valid = await page.evaluate(() => {
      const root = document.documentElement;
      const region = document.querySelector('.visual-stage');
      return root.scrollWidth <= root.clientWidth + 1 && region.clientHeight > 200 &&
        !/NaN|undefined/.test(region.innerText);
    });
    assert.ok(valid, label);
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
        await fit(id + ' desk ' + width);
        await expect(work.locator('button:enabled').first()).toBeVisible();
        await guide();
        const choices = stage.locator('.visual-steps button');
        const count = await choices.count();
        assert.ok(count >= 5);
        for (let step = 0; step < count; step++) {
          await choices.nth(step).click();
          await expect(page.locator('.visual-guide')).toHaveAttribute('data-step', String(step));
          await fit(id + ' ' + step + ' at ' + width);
          frames++;
        }
        await button('动手试试').click();
      }
      assert.equal(frames, 75);
    }

    await jump('scytale');
    const tape = work.locator('.cd-tape button');
    await tape.nth(3).click();
    await expect(work.locator('.hands-feedback')).toHaveAttribute('data-miss','true');
    for (const i of [0,3,6,9,1,4,7,10,2,5,8,11]) await tape.nth(i).click();
    await expect(work.locator('.cd-result')).toContainText('MAEETOETATHK');

    await jump('caesar');
    const wheel = work.locator('.hand-wheel');
    await wheel.locator('[data-letter="C"] text').first().click();
    await expect(work.locator('.hand-dial-sum')).toContainText('28 mod 26 = 2');
    await button('顺时针移26格').click();
    await expect(work.locator('.hand-dial-sum')).toContainText('54 mod 26 = 2');
    await guide();
    await button('下一步').click();
    await button('上一步').click();
    await button('动手试').click();
    await expect(work.locator('.hand-dial-sum')).toContainText('54 mod 26 = 2');
    await shot('caesar');
    await button('重来').click();
    await expect(work.locator('.hand-dial-sum')).toContainText('25 mod 26 = 25');

    await jump('vigenere');
    for (let i = 0; i < 6; i++) {
      await work.locator('.cd-lookup button[aria-label^="' + 'SUNSUN'[i] + ' 行 ' + 'GARDEN'[i] + ' 列"]').click();
    }
    await expect(work.locator('.cd-result')).toContainText('YUEVYA');

    await jump('rotor');
    await button('输入 A').click();
    await button('输出 C').click();
    await button('顺时针转动一格').click();
    await expect(work.locator('.cd-record')).toContainText('C');

    await jump('xor');
    for (const [i,v] of [...'11101100'].entries()) await button('第 ' + (i+1) + ' 列输出 ' + v).click();
    await expect(work.locator('.bd-cipher')).toContainText('8 / 8');

    await jump('dh');
    for (const n of [2,4,8]) await button('选余数 ' + n).click();
    await button('交换公值').click();
    for (const n of [5,3,4]) await button('选余数 ' + n).click();
    await expect(work.locator('.pd-center')).toContainText('两边结果一致');

    await jump('rsa');
    for (const word of ['平方','再乘 7','发送密文 13','平方','再乘 13','平方','平方','再乘 13','平方','再乘 13']) {
      await work.getByRole('button', { name: new RegExp('^' + word) }).click();
    }
    await expect(work.locator('.hands-feedback')).toContainText('收件人读到 7');

    await jump('curve');
    const plot = work.locator('.hand-plot');
    await plot.scrollIntoViewIfNeeded();
    const rect = await plot.boundingBox();
    const moveTo = (x,y) => page.mouse.move(rect.x + rect.width*x/536, rect.y + rect.height*y/386, { steps: 6 });
    await moveTo(356,108);
    await page.mouse.down();
    await moveTo(356,264);
    await page.mouse.up();
    await expect(work.locator('.hand-coordinates')).toContainText('R ≈ (1, -1)');
    await work.getByLabel('Q 的横坐标').press('Home');
    await expect(work.locator('.hand-coordinates')).toContainText('Q ≈ (-0.5');
    await button('模 7 的点阵').click();
    for (const y of [1,2,5]) await button('坐标 3, ' + y).click();
    await expect(work.locator('.hand-field [data-hit=true]')).toHaveCount(2);
    await shot('curve');

    await jump('aes');
    for (let row = 1; row <= 3; row++) {
      for (let n = 0; n < row; n++) await button('第 ' + row + ' 行左移一格').click();
    }
    await expect(work.locator('.bd-track[data-done=true]')).toHaveCount(4);

    await jump('hash');
    for (const n of [2,13,22]) await work.locator('.bd-stop[data-mark="' + n + '"]').click();
    await button('把三行逐位异或').click();
    await expect(work.locator('.bd-result code')).toHaveText('ce20b47e');

    await jump('signature');
    await work.getByLabel('原文', { exact:true }).fill('明早九点见');
    await button('签名并发送').click();
    await button('用公钥验签').click();
    await expect(work.getByRole('status')).toContainText('验签通过');
    await button('改一个字').click();
    await expect(work.getByRole('status')).not.toContainText('验签通过');
    await button('用公钥验签').click();
    await expect(work.getByRole('status')).toContainText('验签未通过');
    await button('恢复原文').click();
    await button('用公钥验签').click();
    await expect(work.getByRole('status')).toContainText('验签通过');

    await jump('kem');
    for (const [source, target] of [3,0,1,2].entries()) {
      await work.locator('.pd-source button').nth(source).click();
      await work.locator('[data-pd-drop="' + target + '"]').click();
    }
    const sum = work.locator('.pd-add button');
    for (let i=0; i<4; i++) await sum.nth(i).click();
    await expect(sum).toHaveText(['6','4','12','4']);
    await guide();
    await page.locator('.pk-variants select').selectOption('1024');
    await expect(stage.locator('.pk-variants a')).toHaveAttribute('href', /variant=1024/);
    const notes = page.locator('.math-notes');
    for (const id of ['kem','rsa','aes']) {
      if (id !== 'kem') await jump(id);
      await notes.locator('summary').click();
      if (id === 'rsa') {
        await notes.getByLabel('划掉 5 的倍数').uncheck();
        await expect(notes.locator('output')).toContainText('= 50');
      } else if (id === 'aes') {
        await notes.getByRole('button', { name: '第 1 位' }).click();
        await expect(notes.locator('output')).toContainText('= 18');
      } else {
        await notes.getByRole('button', { name: '再乘一次 x' }).click();
        await expect(notes.locator('output')).toContainText('≡ 16');
      }
      await page.setViewportSize({width:320,height:568});
      await fit('math note ' + id);
      await page.setViewportSize({width:1440,height:975});
    }
    await page.goBack();
    await expect(stage).toHaveAttribute('data-chapter','rsa');
    await page.setViewportSize({width:390,height:844});
    await jump('caesar');
    await button('换一道题').click();
    await button('逆时针移1格').click();
    await button('逆时针移1格').click();
    await expect(work.locator('.hand-dial-sum')).toContainText('− 2');
    await shot('mobile');
    for (const [path, dialog, query, chapter] of [
      ['/', '.jump-dialog', '点加法', 'curve'],
      ['/pqc-practice/index.html', '#practice-search-dialog', '异或', 'xor'],
    ]) {
      await page.goto(base + path, { waitUntil: 'networkidle' });
      await page.locator('.jump-trigger').click();
      const search = page.locator(dialog);
      await search.locator('input[type=search]').fill(query);
      await search.locator('a[href="/visual?chapter=' + chapter + '"]').click();
      await expect(stage).toHaveAttribute('data-chapter', chapter);
      await expect(work).toBeVisible();
    }
    console.log(name, '12 hands-on exercises, preserved work, 75 guided steps at two widths and native verification passed');
  } finally {
    await page.context().close();
  }
}
