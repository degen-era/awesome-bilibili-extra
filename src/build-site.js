// 由 RAW_DATA 数据源生成 GitHub Pages 静态清单页（与 README 同源，无第三方依赖）。
// 用法: node src/build-site.js  ->  _site/index.html
const fs = require('fs');
const path = require('path');

const root = process.cwd();
const CATEGORIES = [
  ['浏览器扩展 · 全站扩展', 'RAW_DATA/浏览器扩展/全站扩展.yml'],
  ['浏览器扩展 · 主站扩展', 'RAW_DATA/浏览器扩展/主站扩展.yml'],
  ['浏览器扩展 · 直播扩展', 'RAW_DATA/浏览器扩展/直播扩展.yml'],
  ['篡改猴脚本 · 全站脚本', 'RAW_DATA/篡改猴脚本/全站脚本.yml'],
  ['篡改猴脚本 · 主站脚本', 'RAW_DATA/篡改猴脚本/主站脚本.yml'],
  ['篡改猴脚本 · 直播脚本', 'RAW_DATA/篡改猴脚本/直播脚本.yml'],
  ['下载工具', 'RAW_DATA/下载工具.yml'],
  ['直播相关工具', 'RAW_DATA/直播相关工具.yml'],
  ['UP 工具', 'RAW_DATA/UP_工具.yml'],
  ['开发', 'RAW_DATA/开发.yml'],
  ['第三方客户端', 'RAW_DATA/第三方客户端.yml'],
  ['每日任务', 'RAW_DATA/每日任务.yml'],
  ['监听与推送', 'RAW_DATA/监听与推送.yml'],
  ['数据分析', 'RAW_DATA/数据分析.yml'],
  ['相关插件', 'RAW_DATA/相关插件.yml'],
  ['其他', 'RAW_DATA/其他.yml'],
];
const FROM_LINK = {
  github: 'https://github.com/',
  greasyfork: 'https://greasyfork.org/zh-CN/scripts/',
};

function parseYml(text) {
  const entries = [];
  let cur = null;
  for (const line of text.split('\n')) {
    const name = line.match(/^- name:\s*(.+?)\s*$/);
    if (name) {
      if (cur) entries.push(cur);
      cur = { name: name[1].replace(/^"|"$/g, ''), icon: [] };
      continue;
    }
    if (!cur) continue;
    const field = line.match(/^  (link|from|description):\s*(.+?)\s*$/);
    if (field) cur[field[1]] = field[2].replace(/^"|"$/g, '');
    const icon = line.match(/^    - (.+?)\s*$/);
    if (icon) cur.icon.push(icon[1]);
  }
  if (cur) entries.push(cur);
  return entries;
}

const esc = (s) => String(s ?? '').replace(/[&<>"']/g,
  (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

let total = 0;
const sections = CATEGORIES.map(([title, file], idx) => {
  const entries = parseYml(fs.readFileSync(path.join(root, file), 'utf8'))
    .sort((a, b) => a.name.localeCompare(b.name));
  total += entries.length;
  const cards = entries.map((e) => {
    const url = `${FROM_LINK[e.from] || ''}${e.link}`;
    const chips = (e.icon || []).map((i) => `<span class="chip">${esc(i)}</span>`).join('');
    const search = esc(`${e.name} ${e.description || ''} ${e.link}`.toLowerCase());
    return `<article class="card" data-search="${search}">
      <h3><a href="${esc(url)}" target="_blank" rel="noopener">${esc(e.name)}</a></h3>
      <p>${esc(e.description || '')}</p>
      <div class="meta">${chips}<span class="src">${esc(e.from || '')}</span></div>
    </article>`;
  }).join('\n');
  return `<section id="cat-${idx}" data-title="${esc(title)}">
    <h2>${esc(title)} <small>${entries.length}</small></h2>
    <div class="grid">${cards}</div>
  </section>`;
}).join('\n');

const nav = CATEGORIES.map(([title], idx) =>
  `<a href="#cat-${idx}">${esc(title)}</a>`).join('');

const html = `<!DOCTYPE html>
<html lang="zh-CN">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>Awesome Bilibili Extra · 在线清单</title>
<meta name="description" content="收集让我们在使用哔哩哔哩时更加方便的浏览器扩展、油猴脚本与程序，共 ${total} 条，持续巡检维护。">
<meta property="og:type" content="website">
<meta property="og:site_name" content="Awesome Bilibili Extra">
<meta property="og:title" content="Awesome Bilibili Extra · 在线清单">
<meta property="og:description" content="收集让我们在使用哔哩哔哩时更加方便的浏览器扩展、油猴脚本与程序，共 ${total} 条，持续巡检维护。">
<meta property="og:url" content="https://degenerate-era.github.io/awesome-bilibili-extra/">
<meta property="og:image" content="https://degenerate-era.github.io/awesome-bilibili-extra/og.png">
<meta property="og:image:width" content="1200">
<meta property="og:image:height" content="630">
<meta property="og:image:alt" content="Awesome Bilibili Extra · 让哔哩哔哩更好用的扩展、脚本、程序清单">
<meta name="twitter:card" content="summary_large_image">
<meta name="twitter:title" content="Awesome Bilibili Extra · 在线清单">
<meta name="twitter:description" content="收集让我们在使用哔哩哔哩时更加方便的浏览器扩展、油猴脚本与程序，共 ${total} 条，持续巡检维护。">
<meta name="twitter:image" content="https://degenerate-era.github.io/awesome-bilibili-extra/og.png">
<style>
:root{color-scheme:light dark;--bg:#fff;--fg:#1f2328;--muted:#656d76;--card:#f6f8fa;--border:#d0d7de;--accent:#fb7299}
@media(prefers-color-scheme:dark){:root{--bg:#0d1117;--fg:#e6edf3;--muted:#8b949e;--card:#161b22;--border:#30363d}}
*{box-sizing:border-box}body{margin:0;font-family:-apple-system,"Segoe UI","PingFang SC","Microsoft YaHei",sans-serif;background:var(--bg);color:var(--fg)}
header{padding:2rem 1rem 1rem;text-align:center}h1{margin:0 0 .5rem;font-size:1.8rem}
header p{color:var(--muted);margin:.25rem 0}
#search{width:min(560px,92vw);padding:.65rem 1rem;font-size:1rem;border:1px solid var(--border);border-radius:999px;background:var(--card);color:var(--fg)}
nav{position:sticky;top:0;background:var(--bg);border-bottom:1px solid var(--border);padding:.5rem 1rem;display:flex;gap:.75rem;overflow-x:auto;white-space:nowrap;z-index:1}
nav a{color:var(--fg);text-decoration:none;font-size:.9rem}nav a:hover{color:var(--accent)}
main{max-width:1100px;margin:0 auto;padding:0 1rem 3rem}
h2{margin:2rem 0 1rem;font-size:1.3rem}h2 small{color:var(--muted);font-weight:normal}
.grid{display:grid;grid-template-columns:repeat(auto-fill,minmax(300px,1fr));gap:.75rem}
.card{background:var(--card);border:1px solid var(--border);border-radius:10px;padding:.9rem 1rem}
.card h3{margin:0 0 .4rem;font-size:1rem;word-break:break-all}
.card h3 a{color:var(--fg);text-decoration:none}.card h3 a:hover{color:var(--accent)}
.card p{margin:0 0 .6rem;color:var(--muted);font-size:.9rem;line-height:1.5}
.chip{display:inline-block;border:1px solid var(--border);border-radius:999px;padding:.05rem .5rem;font-size:.75rem;margin:0 .3rem .3rem 0;color:var(--muted)}
.src{font-size:.75rem;color:var(--accent)}
footer{text-align:center;color:var(--muted);padding:2rem 1rem;font-size:.85rem}
.hidden{display:none}
</style>
</head>
<body>
<header>
  <h1>Awesome Bilibili Extra</h1>
  <p>收集让我们在使用哔哩哔哩时更加方便的浏览器扩展、油猴脚本与程序，共 ${total} 条，持续巡检维护。</p>
  <p><input id="search" type="search" placeholder="搜索项目名称或描述…" aria-label="搜索项目"></p>
</header>
<nav>${nav}</nav>
<main>
${sections}
<p id="empty" class="hidden">没有匹配的项目。</p>
</main>
<footer>数据源与 <a href="https://github.com/xinvxueyuan/awesome-bilibili-extra">GitHub 仓库</a> 同步生成 · 已删库/归档项目会被定期移除</footer>
<script>
const input=document.getElementById('search');
input.addEventListener('input',()=>{
  const q=input.value.trim().toLowerCase();let any=false;
  document.querySelectorAll('section').forEach(sec=>{
    let visible=0;
    sec.querySelectorAll('.card').forEach(card=>{
      const show=!q||card.dataset.search.includes(q);
      card.classList.toggle('hidden',!show);if(show)visible++;
    });
    sec.classList.toggle('hidden',visible===0);if(visible)any=true;
  });
  document.getElementById('empty').classList.toggle('hidden',any);
});
</script>
</body>
</html>
`;

fs.mkdirSync(path.join(root, '_site'), { recursive: true });
fs.writeFileSync(path.join(root, '_site', 'index.html'), html);
const ogSrc = path.join(root, 'assets', 'og.png');
if (fs.existsSync(ogSrc)) fs.copyFileSync(ogSrc, path.join(root, '_site', 'og.png'));
console.log(`built _site/index.html with ${total} entries`);
