import assert from 'node:assert/strict';
import { expect } from 'playwright/test';

// Technical reading and real browser-side experiments, using the responsive
// harness's local edition. Certificate testing stops before any submission.
export async function checkProjectJourneys(page, base, output, name) {
  const open = path => page.goto(base + path, { waitUntil: 'networkidle' });
  const button = label => page.getByRole('button', { name: label, exact: true });
  await page.setViewportSize({ width: 390, height: 844 });
  await open('/');
  await expect(page.locator('#morning a[href^="/news/"]').first()).toBeVisible();
  await expect(page.locator('#research a[href^="/research/"]').first()).toBeVisible();
  const chat = page.locator('visitor-room');
  await chat.getByRole('button', { name: /访客聊天室.*2 人在线/ }).click();
  const room = chat.getByRole('dialog');
  await expect(room).toBeVisible();
  if (output) await room.screenshot({ path: output + '/' + name + '-visitor-empty.png' });
  const draft = room.getByRole('textbox');
  await draft.fill('大家好，今天在读什么？');
  await draft.press('Enter');
  await expect(draft).toHaveValue('');
  await expect(room.locator('article')).toHaveCount(2);
  await expect(room.getByText('你好！我在读 <b>ML-KEM</b>。')).toBeVisible();
  await expect(room.locator('article b')).toHaveCount(0);
  if (output) await room.screenshot({ path: output + '/' + name + '-visitor-chat.png' });
  await room.getByRole('button', { name: /屏蔽 Falcon/ }).click();
  await expect(room.locator('article')).toHaveCount(1);
  await room.getByRole('button', { name: /挥手/ }).click();
  await expect(room.locator('article.own p').last()).toHaveText('👋');
  await expect(room.locator('article:not(.own)')).toHaveCount(0);
  await draft.fill('保留这份草稿');
  await page.context().setOffline(true);
  await expect(room.getByRole('status')).toHaveText('连接已断开');
  await expect(room.getByRole('button', { name: '发送' })).toBeDisabled();
  await page.context().setOffline(false);
  await expect(room.getByRole('status')).toHaveText('2 人在线');
  await expect(draft).toHaveValue('保留这份草稿');
  await page.keyboard.press('Escape');
  await expect(room).toBeHidden();
  const resources = await page.locator('#projects a').evaluateAll(nodes => nodes.map(node => node.pathname));
  for (const path of ['/topics', '/pqc-arsenal', '/naiwa-certificate', '/tracking/algorithms', '/tracking/performance']) {
    assert.ok(resources.includes(path), 'missing home resource ' + path);
  }
  const trigger = page.locator('.jump-trigger');
  await trigger.focus();
  await page.keyboard.press('Control+k');
  const dialog = page.locator('.jump-dialog');
  const search = dialog.getByRole('searchbox');
  await expect(search).toBeFocused();
  const destinations = await dialog.locator('.jump-collection a').evaluateAll(nodes => nodes.map(node => node.pathname));
  assert.deepEqual(destinations.sort(), [
    '/', '/about', '/news', '/news/subscribe', '/research', '/topics', '/tracking', '/knowledge', '/notebook', '/research/tlcp-benchmark',
    '/pqc-arsenal', '/pqc-practice', '/naiwa-certificate',
  ].sort());
  if (output) await dialog.screenshot({ path: output + '/' + name + '-directory.png' });
  await search.fill('图鉴');
  await search.dispatchEvent('keydown', { key: 'Enter', isComposing: true });
  await expect(dialog.locator('a[href="/pqc-arsenal"]')).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(dialog).toBeHidden();
  await expect(trigger).toBeFocused();
  assert.notEqual(await page.evaluate(() => document.body.style.overflow), 'hidden');

  // Exercise the shared React header in both directions across the static lab.
  for (const path of ['/pqc-practice', '/about', '/news', '/topics', '/pqc-arsenal']) {
    await trigger.click();
    await page.locator('dialog[open] a[href="' + path + '"]').click();
    await page.waitForURL(url => url.pathname.replace(/\/index\.html$/, '').replace(/\/$/, '') === path);
    await expect(page.locator('main#main-content h1')).toBeVisible();
    await expect(page.locator('dialog[open]')).toHaveCount(0);
    assert.notEqual(await page.evaluate(() => document.body.style.overflow), 'hidden', 'scroll lock after navigation');
  }
  const catalog = page.getByRole('searchbox', { name: '查找算法' });
  await catalog.fill('ML-KEM');
  await expect(page.locator('.algorithm-directory-grid article')).toHaveCount(1);
  console.log(name, 'directory, keyboard navigation and algorithm filter passed');

  for (const [algorithm, family, variant] of [
    ['ml-dsa', 'mldsa', '65'], ['slh-dsa', 'slhdsa', '128s'], ['ml-kem', 'mlkem', '768'],
  ]) {
    await open('/');
    await page.locator('main a[href*="algorithm=' + algorithm + '"][href*="variant=' + variant + '"]').first().click();
    await expect(page.locator('#family')).toHaveValue(family);
    await expect(page.locator('#variant')).toHaveValue(variant);
    if (family === 'slhdsa') await expect(page.locator('#hash')).toHaveValue('sha2');
  }
  for (const target of ['kem-generate', 'kem-send-public', 'kem-encapsulate', 'kem-send-cipher', 'kem-decapsulate']) {
    await page.locator('#guide-action[data-target="' + target + '"][aria-disabled="false"]').click();
  }
  await expect(page.locator('#guide-number')).toHaveText('✓');
  await page.locator('#kem-bob-cipher').fill('00');
  await expect(page.locator('#guide-number')).not.toHaveText('✓');
  await expect(page.locator('#kem-decapsulate')).toBeDisabled();
  await expect(page.locator('#message')).not.toContainText('验证通过');
  console.log(name, 'parameter links, ML-KEM exchange and stale result invalidation passed');

  await open('/research');
  const query = page.getByLabel('搜索研究全文');
  await query.fill('SMTP RFC9846');
  await query.press('Enter');
  await page.waitForURL(/research\?q=/);
  await page.locator('.research-card[id*="smtp"] a[href^="/research/"]').first().click();
  await expect(page.locator('main h1')).toContainText('SMTP');
  assert.equal(new URL(page.url()).searchParams.get('q'), 'SMTP RFC9846');

  await open('/tracking');
  const reference = page.getByLabel('搜索技术资料');
  await reference.fill('RFC 9954');
  await reference.press('Enter');
  await expect(page.locator('.tracking-results a[href="/tracking/protocols/tls"]')).toBeVisible();
  await open('/tracking/performance');
  await button('数据规模').click();
  await button('数字签名 (DSA)').click();
  await expect(page.getByRole('region', { name: '数据规模明细' })).toContainText('ML-DSA');
  console.log(name, 'research, reference search and performance comparison passed');

  await open('/topics');
  await page.getByLabel('查找专题').fill('ML-KEM');
  await button('追踪ML-KEM').click();
  await page.reload({ waitUntil: 'networkidle' });
  await button('只看我追踪的').click();
  await expect(page.locator('.dossier-card')).toHaveCount(1);
  await page.getByRole('link', { name: 'ML-KEM', exact: true }).click();
  await expect(button('已追踪此专题')).toHaveAttribute('aria-pressed', 'true');
  const event = page.locator('.dossier-timeline > li').first();
  await event.getByRole('button', { name: /^标为已读/ }).click();
  await expect(event).toHaveAttribute('data-read', 'true');
  await page.reload({ waitUntil: 'networkidle' });
  await expect(event).toHaveAttribute('data-read', 'true');
  console.log(name, 'topic filters and local reading history passed');

  await open('/knowledge');
  await page.locator('#protocols details summary').click();
  await expect(page.locator('#protocols details a[href="/research/smtp-starttls-hybrid-offer"]')).toBeVisible();
  await page.locator('#protocols .knowledge-lead').click();
  await expect(page.locator('main h1')).toContainText('SMTP');
  const getFile = async (selector, pattern) => {
    const [file] = await Promise.all([page.waitForEvent('download'), page.locator(selector).first().click()]);
    assert.match(file.suggestedFilename(), pattern);
    const buffer = await file.createReadStream();
    let text = '';
    buffer.setEncoding('utf8');
    for await (const chunk of buffer) text += chunk;
    return text;
  };
  assert.match(await getFile('a[download][href$="/brief"]', /\.md$/), /我的复核记录/);
  const csv = await getFile('a[download][href="/research/smtp-acceptance"]', /\.csv$/);
  assert.equal(csv.trim().split('\n').length, 33);
  await button('加入手记').click();
  await page.getByRole('link', { name: '查看手记' }).click();
  await expect(page.locator('.book-list article')).toContainText('SMTP');
  await button('编辑').click();
  await page.getByLabel('判断与证据').fill('复核 32 条公开样例');
  await button('保存修改').click();
  await page.reload({ waitUntil: 'networkidle' });
  await expect(page.locator('.book-list article')).toContainText('复核 32 条公开样例');
  await trigger.click();
  await search.fill('ML-DSA 换钥');
  await expect(dialog.locator('a[href="/research/mldsa-external-mu-key-binding"]')).toBeVisible();
  await search.press('Enter');
  await expect(page.locator('main h1')).toContainText('ML-DSA');
  console.log(name, 'knowledge paths, article exports, saved notes and full-text lookup passed');

  await open('/research/tlcp-benchmark');
  await button('查看算例').click();
  await expect(page.locator('.tlcp-workspace')).toContainText('合成数据');
  await button('返回我的样本').click();
  await page.locator('.tlcp-files input').setInputFiles({
    name: 'timings.csv', mimeType: 'text/csv',
    buffer: Buffer.from('baseline_ms,candidate_ms\n1,2\n3,4\n5,6\nX,8'),
  });
  await expect(page.locator('table')).toContainText('+33.33%');
  assert.match(await getFile('.tlcp-workspace section[aria-label="统计结果"] header button', /\.csv$/), /33.3333/);
  await button('将统计结果存入研究手记').click();
  await page.getByRole('link', { name: '查看已保存的统计' }).click();
  await expect(page.locator('.book-list article').first()).toContainText('33.33%');
  await expect(page.locator('.book-list article')).toHaveCount(2);
  await open('/news#focus');
  await button('选择方向').click();
  await page.getByLabel('自选关键词').fill('AI');
  await button('应用').click();
  await expect(page.locator('#focus .focus-title').first()).toBeVisible();
  await page.reload({ waitUntil: 'networkidle' });
  await expect(page.locator('#focus .focus-title').first()).toBeVisible();
  await button('调整关注').click();
  await button('清空关注').click();
  console.log(name, 'benchmark CSV, local summary and topic preference persistence passed');

  await open('/naiwa-certificate');
  await page.getByLabel('持有人昵称').fill('offline-test');
  await button('准备 CSR').click();
  await page.waitForURL('**/naiwa-certificate/prepare');
  await button('在本机生成密钥和 CSR').click();
  await expect(button('下载 CSR')).toBeVisible();
  await expect(button('核对申请')).toBeDisabled();
  console.log(name, 'local CSR preparation and export prerequisite passed');
}
