// 由 projects/<slug>/project.json 数据集生成 GitHub Pages 静态站点（无第三方依赖）。
// 用法: node src/build-site.js  ->  _site/index.html + _site/projects/<slug>/index.html
const fs = require('fs');
const path = require('path');

const root = process.cwd();
const SITE = 'https://degenerate-era.github.io/awesome-bilibili-extra';
const FROM_LINK = {
  github: 'https://github.com/',
  greasyfork: 'https://greasyfork.org/zh-CN/scripts/',
};
const ICON_SVG = {
  py: 'python', python: 'python', node: 'nodejs', nodejs: 'nodejs', ts: 'tsnode',
  typescript: 'tsnode', js: 'javascript', javascript: 'javascript', jar: 'openjdk',
  java: 'openjdk', springboot: 'springboot', 'spring-boot': 'springboot', 'c#': 'csharp',
  csharp: 'csharp', c: 'c', 'c++': 'cplusplus', cplusplus: 'cplusplus', php: 'php',
  rust: 'rust', dart: 'dart', sh: 'shell', shell: 'shell', kotlin: 'kotlin', vue: 'vue',
  svelte: 'svelte', swift: 'swift', flutter: 'flutter', exe: 'windows', cli: 'terminal',
  docker: 'docker', go: 'go', golang: 'go', web: 'edge', android: 'android',
  linux: 'linux', apple: 'apple', mac: 'apple', ios: 'apple',
};

const esc = (s) => String(s ?? '').replace(/[&<>"']/g,
  (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

const categories = JSON.parse(
  fs.readFileSync(path.join(root, 'projects', 'categories.json'), 'utf8')).categories;
const catLabel = Object.fromEntries(categories.map((c) => [c.id, c.label]));

const projects = [];
for (const entry of fs.readdirSync(path.join(root, 'projects'), { withFileTypes: true })) {
  if (!entry.isDirectory() || entry.name.startsWith('_')) continue;
  const p = JSON.parse(fs.readFileSync(
    path.join(root, 'projects', entry.name, 'project.json'), 'utf8'));
  p.url = `${FROM_LINK[p.from] || ''}${p.link}`;
  p.categoryLabel = catLabel[p.category] || p.category;
  projects.push(p);
}
projects.sort((a, b) => a.name.localeCompare(b.name));
const total = projects.length;
const byCat = new Map(categories.map((c) => [c.id, []]));
for (const p of projects) (byCat.get(p.category) || byCat.set(p.category, []).get(p.category)).push(p);

const iconChips = (p, prefix) => (p.icons || []).map((i) => {
  const svg = ICON_SVG[String(i).toLowerCase()];
  return svg
    ? `<span class="chip"><img src="${prefix}svg/${svg}.svg" alt="${esc(i)}" width="14" height="14"> ${esc(i)}</span>`
    : `<span class="chip">${esc(i)}</span>`;
}).join('');

const CSS = `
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
.chip{display:inline-flex;align-items:center;gap:.25rem;border:1px solid var(--border);border-radius:999px;padding:.05rem .5rem;font-size:.75rem;margin:0 .3rem .3rem 0;color:var(--muted)}
.src{font-size:.75rem;color:var(--accent)}
footer{text-align:center;color:var(--muted);padding:2rem 1rem;font-size:.85rem}
.hidden{display:none}
.detail{max-width:820px;margin:0 auto;padding:1rem}
.detail h1{font-size:1.6rem;word-break:break-all}
.detail .desc{font-size:1.05rem;line-height:1.7}
table.meta{border-collapse:collapse;margin:1.5rem 0;width:100%}
table.meta th,table.meta td{border:1px solid var(--border);padding:.5rem .75rem;text-align:left;font-size:.92rem}
table.meta th{background:var(--card);width:9rem;color:var(--muted);font-weight:normal}
.shots img{max-width:100%;border:1px solid var(--border);border-radius:10px;margin:.5rem 0}
a{color:var(--accent)}
`;

function head({ title, description, url, image }) {
  return `<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${esc(title)}</title>
<meta name="description" content="${esc(description)}">
<meta property="og:type" content="website">
<meta property="og:site_name" content="Awesome Bilibili Extra">
<meta property="og:title" content="${esc(title)}">
<meta property="og:description" content="${esc(description)}">
<meta property="og:url" content="${esc(url)}">
<meta property="og:image" content="${esc(image)}">
<meta name="twitter:card" content="summary_large_image">
<meta name="twitter:title" content="${esc(title)}">
<meta name="twitter:description" content="${esc(description)}">
<meta name="twitter:image" content="${esc(image)}">
<style>${CSS}</style>`;
}

// ---- 列表页 ----
const sections = categories.map((c, idx) => {
  const entries = byCat.get(c.id) || [];
  const cards = entries.map((p) => {
    const search = esc(`${p.name} ${p.description} ${p.link} ${(p.tags || []).join(' ')}`.toLowerCase());
    return `<article class="card" data-search="${search}">
      <h3><a href="projects/${esc(p.slug)}/">${esc(p.name)}</a></h3>
      <p>${esc(p.description)}</p>
      <div class="meta">${iconChips(p, '')}<span class="src">${esc(p.from)}</span>
      <a href="${esc(p.url)}" target="_blank" rel="noopener">原项目 ↗</a></div>
    </article>`;
  }).join('\n');
  return `<section id="cat-${idx}" data-title="${esc(c.label)}">
    <h2>${esc(c.label)} <small>${entries.length}</small></h2>
    <div class="grid">${cards}</div>
  </section>`;
}).join('\n');
const nav = categories.map((c, idx) => `<a href="#cat-${idx}">${esc(c.label)}</a>`).join('');
const listDesc = `收集让我们在使用哔哩哔哩时更加方便的浏览器扩展、油猴脚本与程序，共 ${total} 条，持续巡检维护。`;
const indexHtml = `<!DOCTYPE html>
<html lang="zh-CN">
<head>
${head({ title: 'Awesome Bilibili Extra · 在线清单', description: listDesc, url: `${SITE}/`, image: `${SITE}/og.png` })}
</head>
<body>
<header>
  <h1>Awesome Bilibili Extra</h1>
  <p>${esc(listDesc)}</p>
  <p><input id="search" type="search" placeholder="搜索项目名称或描述…" aria-label="搜索项目"></p>
</header>
<nav>${nav}</nav>
<main>
${sections}
<p id="empty" class="hidden">没有匹配的项目。</p>
</main>
<footer>数据源与 <a href="https://github.com/degenerate-era/awesome-bilibili-extra">GitHub 仓库</a> 同步生成 · 已删库/归档项目会被定期移除</footer>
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

// ---- 详情页 ----
function detailHtml(p) {
  const pageUrl = `${SITE}/projects/${p.slug}/`;
  const assetImg = p.assets?.icon || p.assets?.screenshots?.[0];
  const ogImage = assetImg ? `${pageUrl}assets/${assetImg}` : `${SITE}/og.png`;
  const shots = (p.assets?.screenshots || [])
    .map((s) => `<img src="assets/${esc(s)}" alt="${esc(p.name)} 截图" loading="lazy">`).join('\n');
  const iconImg = p.assets?.icon
    ? `<p><img src="assets/${esc(p.assets.icon)}" alt="${esc(p.name)} 图标" width="96" height="96"></p>` : '';
  const related = (byCat.get(p.category) || []).filter((x) => x.slug !== p.slug).slice(0, 6);
  const rows = [
    ['分类', esc(p.categoryLabel)],
    ['来源', esc(p.from)],
    ['原项目', `<a href="${esc(p.url)}" target="_blank" rel="noopener">${esc(p.link)}</a>`],
    ['语言/平台', iconChips(p, '../../') || '—'],
    ['标签', (p.tags || []).map(esc).join('、') || '—'],
    ['状态', esc(p.status)],
    ['收录日期', esc(p.addedAt || '—')],
    ['更新日期', esc(p.updatedAt || '—')],
  ].map(([k, v]) => `<tr><th>${k}</th><td>${v}</td></tr>`).join('\n');
  return `<!DOCTYPE html>
<html lang="zh-CN">
<head>
${head({ title: `${p.name} · Awesome Bilibili Extra`, description: p.description, url: pageUrl, image: ogImage })}
</head>
<body>
<main class="detail">
<p><a href="../../">← 返回清单</a></p>
<h1>${esc(p.name)}</h1>
${iconImg}
<p class="desc">${esc(p.description)}</p>
<p><a href="${esc(p.url)}" target="_blank" rel="noopener">前往原项目 ↗</a></p>
<table class="meta">${rows}</table>
${shots ? `<div class="shots"><h2>截图</h2>${shots}</div>` : ''}
${related.length ? `<h2>同分类项目</h2><ul>${related.map((r) =>
    `<li><a href="../${esc(r.slug)}/">${esc(r.name)}</a> — ${esc(r.description)}</li>`).join('\n')}</ul>` : ''}
</main>
<footer>Awesome Bilibili Extra · <a href="../../">在线清单</a></footer>
</body>
</html>
`;
}

const siteDir = path.join(root, '_site');
fs.rmSync(siteDir, { recursive: true, force: true });
fs.mkdirSync(siteDir, { recursive: true });
fs.writeFileSync(path.join(siteDir, 'index.html'), indexHtml);
const ogSrc = path.join(root, 'assets', 'og.png');
if (fs.existsSync(ogSrc)) fs.copyFileSync(ogSrc, path.join(siteDir, 'og.png'));
const svgDir = path.join(root, 'svg');
if (fs.existsSync(svgDir)) fs.cpSync(svgDir, path.join(siteDir, 'svg'), { recursive: true });
for (const p of projects) {
  const dir = path.join(siteDir, 'projects', p.slug);
  fs.mkdirSync(dir, { recursive: true });
  fs.writeFileSync(path.join(dir, 'index.html'), detailHtml(p));
  const assetsSrc = path.join(root, 'projects', p.slug, 'assets');
  const assets = fs.existsSync(assetsSrc)
    ? fs.readdirSync(assetsSrc).filter((f) => f !== '.gitkeep') : [];
  if (assets.length) {
    fs.mkdirSync(path.join(dir, 'assets'), { recursive: true });
    for (const f of assets) fs.copyFileSync(path.join(assetsSrc, f), path.join(dir, 'assets', f));
  }
}
console.log(`built _site: index + ${total} detail pages`);
