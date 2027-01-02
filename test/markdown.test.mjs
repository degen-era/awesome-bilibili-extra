import test from 'node:test';
import assert from 'node:assert/strict';
import { renderMarkdown } from '../lib/markdown.mjs';

test('纯文本按空行分段并转义 HTML', async () => {
  const html = await renderMarkdown('第一段\n第二行\n\n第二段 <script>alert(1)</script>');
  assert.equal(
    html,
    '<p>第一段<br>第二行</p><p>第二段 &lt;script&gt;alert(1)&lt;/script&gt;</p>',
  );
});

test('空输入返回空字符串', async () => {
  assert.equal(await renderMarkdown(''), '');
  assert.equal(await renderMarkdown('   \n\n  '), '');
});

test('去掉空链接并替换 emoji 短代码', async () => {
  const html = await renderMarkdown('[](https://example.com) :pushpin: 功能说明');
  assert.ok(!html.includes('example.com'));
  assert.ok(html.includes('📌 功能说明'));
});

test('被压成一行的 GFM 表格能拆回多行并包滚动容器', async () => {
  const raw =
    '点击下方表格安装： | Github min（推荐） | Github | GreasyFork | | --- | --- | --- | | 安装 | 安装 | 前往安装 |';
  const html = await renderMarkdown(raw);
  assert.ok(html.includes('<div class="md-table-wrap" tabindex="0"><table>'));
  assert.ok(html.includes('<th scope="col">Github min（推荐）</th>'));
  assert.ok(html.includes('<td>前往安装</td>'));
  assert.ok(!html.includes('| ---'));
});

test('表格里的空单元格不会让列错位', async () => {
  const raw =
    '| 浏览器 | 支持 | 建议 | 说明 | | --- | :---: | --- | --- | | Chrome | ✅ | 暴力猴 | 打开开关 | | Firefox | ✅ | 暴力猴 | | | Safari | ✅ | Tampermonkey | 兼容模式 |';
  const html = await renderMarkdown(raw);
  const rows = html.match(/<tr>[\s\S]*?<\/tr>/g) || [];
  assert.equal(rows.length, 4);
  for (const row of rows) {
    assert.equal((row.match(/<t[dh][\s>]/g) || []).length, 4);
  }
  assert.ok(rows[2].includes('<td>Firefox</td>'));
  assert.ok(rows[3].includes('<td>Safari</td>'));
});

test('列数对不上的残表降级为纯文字，不残留竖线', async () => {
  const raw = '说明 | 正式版 | 预览版 | | ---- | ----';
  const html = await renderMarkdown(raw);
  assert.ok(!html.includes('<table>'));
  assert.ok(!html.includes('|'));
  assert.ok(html.includes('正式版'));
});

test('全空单元格的表格（只剩图片位）直接省略', async () => {
  const raw = '前文\n\n| 亮色 | 暗色 | | --- | --- | | | |';
  const html = await renderMarkdown(raw);
  assert.ok(!html.includes('<table>'));
  assert.ok(html.includes('<p>前文</p>'));
});

test('GitHub alert 标记转成提示卡片，前置文字留在卡片外', async () => {
  const raw = '安装前请先看这里 [!IMPORTANT] 不要用客户端封装！';
  const html = await renderMarkdown(raw);
  assert.ok(html.includes('<p>安装前请先看这里</p>'));
  assert.ok(html.includes('class="md-alert md-alert-important"'));
  assert.ok(html.includes('<strong class="md-alert-title">重要</strong>'));
  assert.ok(html.includes('不要用客户端封装！'));
});

test('同一段里的多个 alert 各自成卡片', async () => {
  const raw = '正文 [!NOTE] 第一条提示 [!WARNING] 第二条警告';
  const html = await renderMarkdown(raw);
  assert.equal((html.match(/class="md-alert /g) || []).length, 2);
  assert.ok(html.includes('md-alert-note'));
  assert.ok(html.includes('md-alert-warning'));
  assert.ok(!html.includes('[!NOTE]'));
  assert.ok(!html.includes('[!WARNING]'));
});

test('被压成一行的编号步骤拆成有序列表', async () => {
  const raw = '安装： 1. 装脚本管理器 2. 打开开发者模式 3. 装脚本';
  const html = await renderMarkdown(raw);
  assert.ok(html.includes('<ol>'));
  assert.equal((html.match(/<li>/g) || []).length, 3);
  assert.ok(html.includes('<li>打开开发者模式</li>'));
});

test('被压成一行的勾选清单转成 ☑ / ☐', async () => {
  const raw = '功能 - [x] 下载视频 - [x] 批量下载 - [ ] 支持代理';
  const html = await renderMarkdown(raw);
  assert.ok(html.includes('<ul>'));
  assert.ok(html.includes('☑ 下载视频'));
  assert.ok(html.includes('☐ 支持代理'));
  assert.ok(!html.includes('<input'));
});

test('只放行 http(s) 链接，javascript: 协议降级为纯文字', async () => {
  const html = await renderMarkdown('[点我](javascript:alert(1)) 和 [官网](https://example.com)');
  assert.ok(!html.includes('javascript:'));
  assert.ok(html.includes('点我'));
  assert.ok(html.includes('<a href="https://example.com" target="_blank" rel="noopener noreferrer">官网</a>'));
});

test('原始 HTML 被转义成文字，不进入输出标签', async () => {
  const html = await renderMarkdown('**粗体** <img src=x onerror=alert(1)> <iframe src="https://x"></iframe>');
  assert.ok(html.includes('<strong>粗体</strong>'));
  assert.ok(!html.includes('<img'));
  assert.ok(!html.includes('<iframe'));
  assert.ok(html.includes('&lt;img'));
});

test('不保留任何事件属性或 style 属性', async () => {
  const html = await renderMarkdown('[x](https://example.com "t\\" onmouseover=alert(1)")');
  assert.ok(!/onmouseover=/i.test(html));
  assert.ok(!/\sstyle=/i.test(html));
});

test('空表头改成普通单元格，避免屏幕阅读器念出空白列名', async () => {
  const html = await renderMarkdown('| | 2.x | 3.0 | | --- | --- | --- | | 核心 | 旧 | 新 |');
  assert.ok(html.includes('<td></td>'));
  assert.ok(!/<th[^>]*>\s*<\/th>/.test(html));
  assert.ok(html.includes('<th scope="col">2.x</th>'));
});
test('表格列标题带 scope=col，屏幕阅读器能报出列名', async () => {
  const html = await renderMarkdown('| 平台 | 安装 | | --- | --- | | macOS | DMG |');
  assert.ok(html.includes('<th scope="col">平台</th>'));
  assert.ok(html.includes('<th scope="col">安装</th>'));
});
test('代码块与表格滚动容器可用键盘聚焦', async () => {
  const html = await renderMarkdown('```bash\ndocker run --restart=always -v ~/config.yml:/etc/bililive-go/config.yml ghcr.io/chigusa/bililive-go\n```');
  assert.ok(html.includes('<pre tabindex="0"><code>'));
  const table = await renderMarkdown('| 平台 | 安装 | | --- | --- | | macOS | DMG |');
  assert.ok(table.includes('md-table-wrap" tabindex="0"'));
});
