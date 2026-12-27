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
  await expect(page.locator('visitor-room')).toHaveCount(0);
  await expect(page.locator('.home-actions a')).toHaveCount(2);
  await expect(page.locator('.home-actions a').first()).toHaveAttribute('href', '/visual');
  await expect(page.locator('.home-actions a').last()).toHaveAttribute('href', '/pqc-practice');
  const resources = await page.locator('#projects a').evaluateAll(nodes => nodes.map(node => node.pathname));
  for (const path of ['/topics', '/pqc-arsenal', '/naiwa-certificate', '/tracking/algorithms', '/tracking/performance']) {
    assert.ok(resources.includes(path), 'missing home resource ' + path);
  }

  const rotors = page.locator('button.rotor-control');
  await expect(rotors).toHaveCount(3);
  const [first, second, third] = await rotors.all();
  await expect(first).toHaveAttribute('data-letter', 'W');
  await expect(second).toHaveAttribute('data-letter', 'Y');
  await expect(third).toHaveAttribute('data-letter', 'B');
  await first.click();
  await expect(first).toHaveAttribute('data-letter', 'X');
  await first.press('ArrowLeft');
  await expect(first).toHaveAttribute('data-letter', 'W');
  await page.keyboard.press('ArrowRight');
  await expect(first).toHaveAttribute('data-letter', 'X');
  await page.keyboard.press('Tab');
  await expect(second).toBeFocused();
  await page.keyboard.press('Enter');
  await expect(second).toHaveAttribute('data-letter', 'Z');
  await page.keyboard.press('ArrowRight');
  await expect(second).toHaveAttribute('data-letter', 'A');
  await page.keyboard.press('ArrowLeft');
  await expect(second).toHaveAttribute('data-letter', 'Z');
  await page.keyboard.press('Tab');
  await expect(third).toBeFocused();
  await page.keyboard.press('Enter');
  await expect(third).toHaveAttribute('data-letter', 'C');
  await expect(first).toHaveAttribute('data-letter', 'X');
  await expect(second).toHaveAttribute('data-letter', 'Z');
  await page.locator('.rotor-caption a[href="/visual?chapter=rotor"]').click();
  await page.waitForURL(url => url.pathname.replace(/\/$/, '') === '/visual' && url.searchParams.get('chapter') === 'rotor');
  await expect(page.locator('.visual-stage[data-chapter="rotor"]')).toBeVisible();
  console.log(name, 'home rotor controls, keyboard wraparound and lesson link passed');

  await open('/');
  const trigger = page.locator('.jump-trigger');
  await trigger.focus();
  await page.keyboard.press('Control+k');
  const dialog = page.locator('.jump-dialog');
  const search = dialog.getByRole('searchbox');
  await expect(search).toBeFocused();
  const destinations = await dialog.locator('.jump-collection a').evaluateAll(nodes => nodes.map(node => node.pathname));
  assert.deepEqual(destinations.sort(), [
    '/', '/about', '/news', '/news/subscribe', '/research', '/topics', '/visual', '/tracking/algorithms', '/knowledge', '/notebook', '/research/tlcp-benchmark',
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

  // Browsing other algorithms must not discard an experiment. Selecting a
  // precise result should switch both the family and the parameter.
  await page.locator('[data-library-shortcut="ngcc"]').click();
  await expect(page.locator('[data-select-family="kem-01"]')).toBeAttached();
  await expect(page.locator('#family')).toHaveValue('mlkem');
  await expect(page.locator('#kem-bob-cipher')).toHaveValue('00');
  await page.locator('#sidebar-search').fill('ML‑KEM 512');
  await page.locator('[data-select-family="mlkem"]').click();
  await expect(page.locator('#variant')).toHaveValue('512');
  await expect(page.locator('#kem-bob-cipher')).toHaveValue('');
  await page.locator('#run-example').click();
  await expect(page.locator('#guide-number')).toHaveText('✓');
  await expect(page.locator('#fact-two')).toContainText('32 / 32');
  await expect(page.locator('#guide-detail')).toContainText('密文 768 B');
  assert.equal(new URL(page.url()).search, '?algorithm=ml-kem&variant=512');

  // Bob can use imported inputs without Alice's local result. This alone
  // cannot establish that both parties obtained the same shared secret.
  {
    const key = await page.locator('#kem-private').inputValue();
    const ciphertext = await page.locator('#kem-bob-cipher').inputValue();
    await page.locator('#clear-all').click();
    await page.locator('#kem-private').fill(key);
    await expect(page.locator('#run-example')).toBeHidden();
    await page.locator('#kem-bob-cipher').fill(ciphertext);
    await page.locator('#guide-action[data-target="kem-decapsulate"]').click();
    await expect(page.locator('#guide')).toHaveAttribute('data-result', 'partial');
    await expect(page.locator('#guide-detail')).toContainText('暂时无法比较');
    await expect(page.locator('#step-list li.complete')).toHaveCount(1);
  }

  await page.locator('[data-task="sig"]').click();
  await expect(page.locator('#kem-private')).toHaveValue('');
  await page.locator('#run-example').click();
  await expect(page.locator('#signature-verdict-title')).toHaveText('签名有效');
  await page.locator('#edit-received').click();
  await expect(page.locator('#verify-message')).toBeFocused();
  await page.locator('#verify-message').fill('另一条测试消息');
  await expect(page.locator('#replay-export')).toBeDisabled();
  await page.locator('#guide-action[data-target="verify-button"]').click();
  await expect(page.locator('#signature-verdict-title')).toHaveText('签名无效');
  await expect(page.locator('#guide')).toHaveAttribute('data-result', 'fail');
  await page.locator('#sidebar-toggle').click();
  await page.locator('#sidebar-search').fill('SLH-DSA-SHAKE-192f');
  await page.locator('[data-select-family="slhdsa"]').click();
  await expect(page.locator('#variant')).toHaveValue('192f');
  await expect(page.locator('#hash')).toHaveValue('shake');
  await expect(page.locator('#verify-message')).toHaveValue('');
  assert.equal(new URL(page.url()).search, '?algorithm=slh-dsa&variant=192f&hash=shake');
  console.log(name, 'directory browsing, exact parameters, complete examples and edited-message verification passed');

  await page.locator('[data-task="hash"]').click();
  await page.locator('#candidate-message').fill('abc');
  await page.locator('#candidate-run').click();
  await expect(page.locator('#candidate-output')).toHaveText(/^[a-f0-9]{256}$/);
  await page.locator('#candidate-message').fill('abcd');
  await expect(page.locator('#candidate-output')).toHaveText('等待计算');
  await page.locator('#sidebar-toggle').click();
  await page.locator('#sidebar-search').fill('Garnet_1024_DM4x4');
  await page.locator('#runnable-only').check();
  await expect(page.locator('[data-select-family="hash-11"]')).toHaveCount(0);
  await page.locator('#runnable-only').uncheck();
  await page.locator('[data-select-family="hash-11"]').click();
  await expect(page.locator('#variant')).toHaveValue('1');
  await expect(page.locator('#candidate-workbench')).toBeHidden();
  await expect(page.locator('#catalog-info')).toHaveAttribute('open', '');
  await expect(page.locator('#candidate-message')).toHaveValue('');

  await page.locator('[data-task="kex"]').click();
  await expect(page.locator('#family')).toHaveValue('kex-02');
  // Prepare, send both public keys, compute + send each of four messages,
  // then derive the two secrets separately.
  for (let i = 0; i < 13; i++) await page.locator('#kex-next').click();
  await expect(page.locator('#kex-exchange')).toHaveAttribute('data-state', 'done');
  await expect(page.locator('#kex-messages li')).toHaveCount(6);
  await expect(page.locator('#candidate-output')).toContainText('相同的 16 B 密钥');
  await page.locator('#kex-reset').click();
  await expect(page.locator('#kex-messages li')).toHaveCount(0);
  await expect(page.locator('#kex-next')).toBeEnabled();
  console.log(name, 'hash invalidation, documentation-only parameters and guided exchange passed');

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
