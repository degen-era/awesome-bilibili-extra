// 由 projects/<slug>/project.json 数据集生成 GitHub Pages 静态站点（构建无第三方依赖）。
// 视觉令牌来自 Astryx（Meta 设计系统）theme-neutral 0.7.35：其生成的主题 CSS 以
// MIT 许可 vendoring 在 src/site/astryx-theme.css（文件头有出处），构建时原样拷到
// _site/；本站 CSS 只引用其令牌（颜色/圆角/阴影/字体），品牌粉保留 B 站色。
// 不引入 React 运行时：574 个详情页全静态生成，保 SEO 与零 JS 详情页。
// 更新令牌：装新版 @astryxdesign/theme-neutral 后覆盖 src/site/astryx-theme.css 即可。
// 用法: node src/build-site.js  ->  _site/index.html + _site/projects/<slug>/index.html
// 版式按 vibe-hub.org 的图鉴形式静态复刻（顶栏领域导航 + 首屏大标题/大搜索/条目统计
// + 分类「N 个条目」分组 + 大白话描述卡片；详情页为编辑式长页：你可能需要 -> 定义
// -> 先知道 -> 预览图 -> 关于/特性/安装章节 -> 接下来看看 -> 延伸阅读）。
// 仅借鉴版式与信息架构，不复制其文案、图片、品牌资产与代码。
// 数据来自 project.json 的 detail 字段（src/enrich-projects.js 抓取填充）；
// 无 detail 的项目自动降级为占位头图 + 基础信息，不留空壳。
// 下架隐藏：上游超过 STALE_DAYS 天未更新的项目不在列表页展示（搜索/计数/推荐同步），
// 详情页保留直链并标注下架 + noindex；恢复更新后下次构建自动重新显示。
const fs = require('fs');
const crypto = require('crypto');
const path = require('path');

const root = process.cwd();
const SITE = 'https://bilibili.devs.dev';
const FROM_LINK = {
  github: 'https://github.com/',
  greasyfork: 'https://greasyfork.org/zh-CN/scripts/',
};
// ---- 下架隐藏机制（构建时判定，不改 project.json） ----
// 判定口径：上游最后更新时间距构建日 > STALE_DAYS 天即下架隐藏。
//   GitHub：detail.stats.pushedAt 与最新 Release 日期取新者；
//   GreasyFork：detail.stats.pushedAt 即脚本代码更新日期（enrich 抓取时写入）。
// 防误杀：无 detail/无更新日期、或抓取快照已超过 DETAIL_MAX_AGE_DAYS 天
// （enrich 失败或其 PR 长时间未合并时快照会变旧）一律保留显示，
// 避免因数据问题把已恢复更新的项目继续藏着。
// 豁免：project.json 设 "staleExempt": true 可豁免（维护者专用，默认无名单）。
const STALE_DAYS = 90;
const DETAIL_MAX_AGE_DAYS = 21;
// SITE_BUILD_DATE 可覆盖构建日（YYYY-MM-DD），便于复现/测试判定结果。
const BUILD_TIME = process.env.SITE_BUILD_DATE
  ? Date.parse(process.env.SITE_BUILD_DATE) : Date.now();

function staleInfo(p) {
  const st = p.detail?.stats || {};
  const dates = [st.pushedAt, st.latestRelease?.publishedAt]
    .filter((d) => d && !Number.isNaN(Date.parse(d))).sort();
  const lastUpdate = dates.length ? dates[dates.length - 1] : null;
  const days = lastUpdate
    ? Math.floor((BUILD_TIME - Date.parse(lastUpdate)) / 86400e3) : null;
  const fetchedAt = p.detail?.fetchedAt;
  const dataAge = fetchedAt && !Number.isNaN(Date.parse(fetchedAt))
    ? Math.floor((BUILD_TIME - Date.parse(fetchedAt)) / 86400e3) : null;
  const stale = p.staleExempt !== true && days != null && days > STALE_DAYS
    && dataAge != null && dataAge <= DETAIL_MAX_AGE_DAYS;
  return { stale, lastUpdate, staleDays: days };
}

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

const fmtNum = (n) => (n == null ? '—'
  : n >= 10000 ? `${(n / 10000).toFixed(1).replace(/\.0$/, '')}万`
  : n >= 1000 ? `${(n / 1000).toFixed(1).replace(/\.0$/, '')}k` : String(n));

function relDate(dateStr) {
  if (!dateStr) return '—';
  const days = Math.floor((BUILD_TIME - Date.parse(dateStr)) / 86400e3);
  const rel = days <= 0 ? '今天' : days === 1 ? '昨天' : days < 30 ? `${days} 天前`
    : days < 365 ? `${Math.floor(days / 30)} 个月前` : `${Math.floor(days / 365)} 年前`;
  return `${dateStr}（${rel}）`;
}

// 头图：资产图 > detail 抓取的 hero/截图 > 无（占位）
function heroOf(p) {
  if (p.assets?.screenshots?.[0]) return `projects/${p.slug}/assets/${p.assets.screenshots[0]}`;
  if (p.detail?.images?.[0]) return p.detail.images[0];
  if (p.detail?.hero) return p.detail.hero;
  if (p.assets?.icon) return `projects/${p.slug}/assets/${p.assets.icon}`;
  return null;
}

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
  Object.assign(p, staleInfo(p));
  projects.push(p);
}
projects.sort((a, b) => a.name.localeCompare(b.name));
// 列表页/搜索/分类计数/同分类推荐只含在架项目；下架项目仅保留详情页直链。
const visible = projects.filter((p) => !p.stale);
const total = visible.length;
const hiddenCount = projects.length - total;
const byCat = new Map(categories.map((c) => [c.id, []]));
for (const p of visible) (byCat.get(p.category) || byCat.set(p.category, []).get(p.category)).push(p);
// 全部下架的分类不出现在导航与列表中，避免空锚点。
const visibleCats = categories.filter((c) => (byCat.get(c.id) || []).length);

const iconChips = (p, prefix) => (p.icons || []).map((i) => {
  const svg = ICON_SVG[String(i).toLowerCase()];
  return svg
    ? `<span class="chip"><img src="${prefix}svg/${svg}.svg" alt="${esc(i)}" width="14" height="14"> ${esc(i)}</span>`
    : `<span class="chip">${esc(i)}</span>`;
}).join('');

const CSS = `
:root{color-scheme:light dark;--bg:var(--color-background-body,#f1f1f1);--fg:var(--color-text-primary,#171717);--muted:var(--color-text-secondary,#6b6b66);--card:var(--color-background-card,#fff);--border:var(--color-border,#e6e2d9);--border-strong:var(--color-border-emphasized,#d4d4d4);--accent:#fb7299;--accent-ink:#d6336c;--ink:var(--color-text-primary,#171717);--radius-card:var(--radius-container,12px);--radius-el:var(--radius-element,10px);--shadow-hover:var(--shadow-low,0 4px 16px rgba(0,0,0,.08))}
@media(prefers-color-scheme:dark){:root{--accent-ink:#ff8fab}}
*{box-sizing:border-box}html{-webkit-text-size-adjust:100%}
body{margin:0;font-family:var(--font-family-body,-apple-system,"Segoe UI",sans-serif),"PingFang SC","Microsoft YaHei",sans-serif;background:var(--bg);color:var(--fg);overflow-x:clip}
a{color:var(--fg);text-decoration:underline;text-underline-offset:3px;text-decoration-color:var(--border)}a:hover{text-decoration-color:var(--accent)}
a,input,button{touch-action:manipulation;-webkit-tap-highlight-color:transparent}
a:focus-visible,input:focus-visible,button:focus-visible{outline:2px solid var(--accent);outline-offset:2px}
img{max-width:100%}
.topbar{position:sticky;top:0;z-index:30;display:flex;align-items:center;gap:1rem;
  padding:.55rem 1.25rem;padding-top:max(.55rem,env(safe-area-inset-top));
  background:color-mix(in srgb,var(--bg) 88%,transparent);backdrop-filter:blur(10px);
  border-bottom:1px solid var(--border)}
.brand{font-weight:800;letter-spacing:-.02em;white-space:nowrap;text-decoration:none}
.brand em{font-style:normal;color:var(--accent)}
.topbar nav{margin:0 auto}
.topbar .gh{font-size:.9rem;white-space:nowrap}
header{max-width:1100px;margin:0 auto;padding:3.2rem 1.25rem 1.6rem}
.eyebrow{font-size:.8rem;letter-spacing:.14em;text-transform:uppercase;color:var(--muted);margin:0 0 .8rem}
header h1{margin:0 0 .9rem;font-size:clamp(2rem,5.2vw,3.4rem);line-height:1.12;letter-spacing:-.03em;max-width:16em}
header h1 em{font-style:normal;color:var(--accent)}
header p.lede{color:var(--muted);margin:0;font-size:1.08rem;line-height:1.75;max-width:42em}
.hero-stats{display:flex;gap:2.2rem;margin:1.6rem 0 0;flex-wrap:wrap}
.hero-stats div b{display:block;font-size:1.7rem;letter-spacing:-.02em}
.hero-stats div span{font-size:.85rem;color:var(--muted)}
.toolbar{max-width:1100px;margin:0 auto;padding:.4rem 1.25rem .2rem}
#search{display:block;width:100%;min-height:56px;padding:.8rem 1.2rem;font-size:1.05rem;border:1px solid var(--border-strong);border-radius:var(--radius-el);background:var(--card);color:var(--fg);appearance:none;-webkit-appearance:none;box-shadow:var(--shadow-hover)}
#search:focus{outline:none;border-color:var(--accent);box-shadow:0 0 0 3px color-mix(in srgb,var(--accent) 28%,transparent)}
/* 分类导航：下拉级联选项器（一级分组按钮 + 二级分类菜单），单行不换行不横滚；
   ≤768px 收成「分类」按钮 + 下拉面板（分组手风琴） */
.nav-wrap{position:relative;max-width:1100px;margin:0 auto}
.cat-toggle{display:none}
nav{display:flex;flex-wrap:nowrap;justify-content:center;gap:.25rem}
.cat-group{position:relative}
.cat-btn{display:inline-flex;align-items:center;gap:.3rem;min-height:40px;padding:.4rem .8rem;
  border:1px solid transparent;border-radius:999px;background:transparent;color:var(--fg);
  font-size:.95rem;cursor:pointer;white-space:nowrap}
.cat-btn:hover,.cat-group.open .cat-btn{background:var(--card);border-color:var(--border);color:var(--accent)}
.cat-btn.active{color:var(--accent);font-weight:700}
.cat-btn .caret{font-size:.7rem;transition:transform .15s}
.cat-group.open .cat-btn .caret{transform:rotate(180deg)}
.cat-menu{position:absolute;top:calc(100% + 6px);left:50%;transform:translateX(-50%) translateY(-4px);
  min-width:220px;max-width:min(320px,calc(100vw - 2rem));padding:.4rem;z-index:20;
  background:var(--card);border:1px solid var(--border);border-radius:12px;
  box-shadow:0 12px 32px rgba(0,0,0,.18);opacity:0;visibility:hidden;transition:opacity .15s,transform .15s,visibility .15s}
.cat-group:first-child .cat-menu{left:0;transform:translateY(-4px)}
.cat-group:last-child .cat-menu{left:auto;right:0;transform:translateY(-4px)}
.cat-group.open .cat-menu{opacity:1;visibility:visible;transform:translateX(-50%) translateY(0)}
.cat-group:first-child.open .cat-menu,.cat-group:last-child.open .cat-menu{transform:translateY(0)}
.cat-menu a{display:flex;align-items:center;justify-content:space-between;gap:1rem;
  min-height:40px;padding:.45rem .7rem;border-radius:8px;color:var(--fg);font-size:.95rem;white-space:nowrap}
.cat-menu a:hover,.cat-menu a:focus-visible{background:var(--bg);color:var(--accent);text-decoration:none}
.cat-menu a.active{color:var(--accent);font-weight:700}
.cat-menu a small{color:var(--muted);font-size:.8rem}
main{max-width:1100px;margin:0 auto;padding:0 1.25rem 3rem}
section{scroll-margin-top:calc(var(--toolbar-h,150px) + 12px);content-visibility:auto;contain-intrinsic-size:auto 900px}
section{border-top:1px solid var(--border);margin-top:2.4rem;padding-top:1.4rem}
h2{margin:0 0 1.1rem;font-size:1.45rem;letter-spacing:-.02em;display:flex;align-items:baseline;gap:.6rem}
h2 small{color:var(--muted);font-weight:normal;font-size:.9rem}
.grid{display:grid;grid-template-columns:repeat(auto-fill,minmax(min(320px,100%),1fr));gap:1rem}
.card{background:var(--card);border:1px solid var(--border);border-radius:var(--radius-card);overflow:hidden;display:flex;flex-direction:column;transition:border-color .15s,transform .15s,box-shadow .15s}
.card:hover{border-color:var(--border-strong);transform:translateY(-2px);box-shadow:var(--shadow-hover)}
.card .thumb{aspect-ratio:16/7;object-fit:cover;width:100%;display:block;background:linear-gradient(135deg,#fb7299,#00a1d6)}
.card .thumb-ph{aspect-ratio:16/7;display:flex;align-items:center;justify-content:center;font-size:2.4rem;font-weight:700;color:#fff;background:linear-gradient(135deg,#fb7299,#00a1d6)}
.card .body{padding:1rem 1.1rem;flex:1;display:flex;flex-direction:column}
.card .say{margin:0 0 .7rem;font-size:1.02rem;line-height:1.65;color:var(--fg);flex:1}
.card h3{margin:0 0 .35rem;font-size:.92rem;word-break:break-all}
.card h3 a{color:var(--fg)}.card h3 a:hover{color:var(--accent)}
.card .meta{margin-top:auto}
.chip{display:inline-flex;align-items:center;gap:.25rem;background:var(--color-background-muted,var(--bg));border:1px solid var(--border);border-radius:999px;padding:.08rem .55rem;font-size:.75rem;margin:0 .3rem .3rem 0;color:var(--muted)}
.src{font-size:.75rem;color:var(--accent-ink);font-weight:600}
footer{text-align:center;color:var(--muted);padding:2rem 1rem;font-size:.85rem}
.hidden{display:none}
.stale-banner{background:var(--card);border:1px solid var(--accent);border-left:6px solid var(--accent);border-radius:10px;padding:.9rem 1.1rem;margin:0 0 1.25rem;line-height:1.7}
/* ---- 详情页（商店式） ---- */
.store{max-width:1100px;margin:0 auto;padding:1rem 1rem 3rem}
.crumb{font-size:.9rem;color:var(--muted);margin:.5rem 0 1rem}
.hero{display:grid;grid-template-columns:minmax(0,1.9fr) minmax(280px,1fr);gap:1.25rem}
@media(max-width:820px){.hero{grid-template-columns:1fr}}
.media .main-img{width:100%;aspect-ratio:16/9;object-fit:cover;border-radius:var(--radius-card);border:1px solid var(--border);display:block;background:var(--card)}
.media .ph{aspect-ratio:16/9;border-radius:14px;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:.5rem;color:#fff;background:linear-gradient(135deg,#fb7299,#00a1d6);padding:1rem;text-align:center}
.media .ph .big{font-size:3.2rem;font-weight:800;line-height:1}
.media .ph .sub{font-size:.95rem;opacity:.92;max-width:90%}
.thumbs{display:flex;gap:.5rem;margin-top:.5rem;overflow-x:auto;padding-bottom:.25rem;scrollbar-width:none;-webkit-overflow-scrolling:touch;scroll-snap-type:x mandatory}
.thumbs::-webkit-scrollbar{display:none}
.thumbs img{width:120px;aspect-ratio:16/9;object-fit:cover;border-radius:8px;border:2px solid transparent;cursor:pointer;flex:none;background:var(--card);scroll-snap-align:start}
.thumbs img.on{border-color:var(--accent)}
.info{background:var(--card);border:1px solid var(--border);border-radius:var(--radius-card);padding:1.1rem 1.2rem;align-self:start}
.info h1{font-size:1.55rem;margin:0 0 .4rem;word-break:break-all}
.info .desc{color:var(--muted);line-height:1.65;margin:0 0 .9rem}
.statgrid{display:grid;grid-template-columns:1fr 1fr;gap:.55rem .8rem;margin:0 0 1rem}
.statgrid div{background:var(--bg);border:1px solid var(--border);border-radius:10px;padding:.5rem .7rem}
.statgrid b{display:block;font-size:1.05rem}
.statgrid span{font-size:.75rem;color:var(--muted)}
.btns{display:flex;flex-direction:column;gap:.55rem}
.btn{display:flex;align-items:center;justify-content:center;min-height:48px;text-align:center;padding:.75rem 1rem;border-radius:var(--radius-el);font-weight:600;background:var(--bg);border:1px solid var(--border);color:var(--fg)}
.btn:hover{text-decoration:none;border-color:var(--accent)}
.btn.primary{background:var(--accent);border-color:var(--accent);color:#fff}
.btn.primary:hover{filter:brightness(1.07)}
.cols{display:grid;grid-template-columns:minmax(0,1.9fr) minmax(280px,1fr);gap:1.25rem;margin-top:1.5rem}
@media(max-width:820px){.cols{grid-template-columns:1fr}}
.panel{background:var(--card);border:1px solid var(--border);border-radius:var(--radius-card);padding:1.1rem 1.3rem;margin-bottom:1.25rem}
.panel h2{margin:.1rem 0 .9rem;font-size:1.15rem}
.panel p{line-height:1.8;margin:.5rem 0;word-break:break-word}
.panel ul.feat{margin:.4rem 0;padding-left:1.2rem;line-height:1.9}
.panel pre{background:var(--bg);border:1px solid var(--border);border-radius:10px;padding:.8rem 1rem;overflow-x:auto;-webkit-overflow-scrolling:touch;font-size:.85rem;line-height:1.6;max-width:100%}
.gallery img{max-width:100%;height:auto;border:1px solid var(--border);border-radius:10px;margin:.4rem 0;display:block}
table.meta{border-collapse:collapse;width:100%}
table.meta th,table.meta td{border-bottom:1px solid var(--border);padding:.55rem .4rem;text-align:left;font-size:.9rem;vertical-align:top;overflow-wrap:anywhere}
table.meta th{width:6.5rem;color:var(--muted);font-weight:normal}
.rel-grid{display:grid;grid-template-columns:repeat(auto-fill,minmax(min(220px,100%),1fr));gap:.75rem}
.mobile-cta{display:none}
/* ≤768px（平板/移动）：「分类」按钮展开下拉面板，分组手风琴，触摸目标 ≥44px */
@media(max-width:768px){
  .cat-toggle{display:flex;align-items:center;justify-content:space-between;gap:.5rem;
    width:100%;min-height:48px;margin-top:.45rem;padding:.55rem 1rem;
    border:1px solid var(--border);border-radius:999px;background:var(--card);
    color:var(--fg);font-size:1rem;cursor:pointer}
  .cat-toggle .cur{color:var(--accent);font-weight:700}
  .cat-toggle .caret{font-size:.75rem;transition:transform .15s}
  .cat-toggle[aria-expanded="true"] .caret{transform:rotate(180deg)}
  nav{display:none;position:absolute;top:calc(100% + 8px);left:0;right:0;z-index:20;
    max-height:min(70vh,560px);overflow-y:auto;-webkit-overflow-scrolling:touch;
    padding:.4rem;background:var(--card);border:1px solid var(--border);border-radius:14px;
    box-shadow:0 12px 32px rgba(0,0,0,.2)}
  nav.open{display:block}
  .cat-group{border-bottom:1px solid var(--border)}
  .cat-group:last-child{border-bottom:0}
  .cat-btn{display:flex;width:100%;min-height:48px;justify-content:space-between;
    padding:.6rem .8rem;border:0;border-radius:8px;font-size:1rem}
  .cat-menu{position:static;transform:none;min-width:0;max-width:none;padding:0 0 .4rem;
    border:0;border-radius:0;box-shadow:none;background:transparent;
    opacity:1;visibility:visible;display:none;transition:none}
  .cat-group.open .cat-menu{display:block;transform:none}
  .cat-menu a{min-height:44px;padding:.55rem .8rem .55rem 1.4rem}
}
/* ---- 详情页（图鉴式编辑长页） ---- */
.article{max-width:820px;margin:0 auto;padding:1.6rem 1.25rem 3rem}
.article .eyebrow{margin-bottom:.6rem}
.article h1{font-size:clamp(1.9rem,4.6vw,2.9rem);line-height:1.15;letter-spacing:-.03em;margin:0 0 .4rem;word-break:break-all}
.article .slug{color:var(--muted);font-size:.95rem;margin:0 0 1.4rem;word-break:break-all}
.say-box{border:1px solid var(--border);border-left:4px solid var(--accent);border-radius:12px;
  background:var(--card);padding:1rem 1.2rem;margin:0 0 1.4rem}
.say-box .lbl{font-size:.8rem;letter-spacing:.12em;color:var(--muted);margin:0 0 .45rem}
.say-box p{margin:0;font-size:1.12rem;line-height:1.7}
.lede-def{font-size:1.08rem;line-height:1.85;margin:0 0 1.2rem}
.know{margin:0 0 1.6rem}
.know .lbl{font-size:.8rem;letter-spacing:.12em;color:var(--muted);margin:0 0 .5rem}
figure.media-fig{margin:0 0 1.8rem}
figure.media-fig img.main-img{width:100%;aspect-ratio:16/9;object-fit:cover;border-radius:16px;border:1px solid var(--border);display:block;background:var(--card)}
figure.media-fig figcaption{color:var(--muted);font-size:.88rem;margin-top:.55rem;line-height:1.6}
.article h2.chap{font-size:1.35rem;margin:2.2rem 0 .9rem;padding-top:1.4rem;border-top:1px solid var(--border)}
.article p{line-height:1.85}
.next-list{border-top:1px solid var(--border)}
.next-list a{display:flex;align-items:baseline;gap:1rem;padding:.95rem .2rem;border-bottom:1px solid var(--border);text-decoration:none}
.next-list a:hover .nm{color:var(--accent)}
.next-list .no{font-variant-numeric:tabular-nums;color:var(--muted);font-size:.9rem}
.next-list .nm{font-weight:700}
.next-list .ds{color:var(--muted);font-size:.92rem;flex:1;line-height:1.55}
.next-list .arr{color:var(--muted)}
.ext-links a{display:inline-flex;align-items:center;min-height:44px;margin:0 .6rem .6rem 0;
  padding:.55rem 1rem;border:1px solid var(--border);border-radius:999px;background:var(--card);text-decoration:none;font-weight:600}
.ext-links a:hover{border-color:var(--ink)}
.ext-links a.primary{background:var(--accent);border-color:var(--accent);color:#fff}
@media(max-width:768px){
  .topbar{padding-left:.9rem;padding-right:.9rem}
  .topbar .gh{display:none}
  header{padding:2rem 1rem 1.2rem}
  .toolbar{padding-left:1rem;padding-right:1rem}
  main{padding:0 1rem 2.5rem}
  .article{padding:1.1rem 1rem 6.5rem}
  .next-list a{flex-wrap:wrap;gap:.4rem .8rem}
  .next-list .ds{flex-basis:100%}
}
/* ---- 移动端 ---- */
@media(max-width:820px){
  .mobile-cta{display:flex;position:fixed;left:0;right:0;bottom:0;z-index:10;gap:.55rem;
    padding:.6rem .8rem calc(.6rem + env(safe-area-inset-bottom));
    background:var(--card);border-top:1px solid var(--border);
    box-shadow:0 -4px 18px rgba(0,0,0,.12)}
  .mobile-cta .btn{flex:1}
  .store{padding-bottom:6.5rem}
}
@media(max-width:640px){
  header{padding:1.25rem .9rem .6rem}h1{font-size:1.45rem}
  .toolbar{padding-left:.75rem;padding-right:.75rem}
  main{padding:0 .75rem 2.5rem}
  h2{margin:1.5rem 0 .8rem;font-size:1.15rem}
  .grid{gap:.65rem}
  .card .body{padding:.8rem .9rem}
  .store{padding:.6rem .75rem 6.5rem}
  .crumb{line-height:1.7}
  .crumb a{display:inline-flex;align-items:center;min-height:44px}
  .hero{gap:1rem}
  .info{padding:1rem}
  .info h1{font-size:1.35rem}
  .panel{padding:1rem;margin-bottom:1rem}
  .cols{gap:0;margin-top:1rem}
  .thumbs img{width:104px}
  table.meta th{width:5.4rem}
  footer{padding:1.5rem .9rem calc(1.5rem + env(safe-area-inset-bottom))}
}
.skip{position:absolute;left:-9999px;top:0;z-index:50;background:var(--card);color:var(--fg);padding:.6rem 1rem;border-radius:0 0 var(--radius-el) 0}
.skip:focus{left:0}
@media(prefers-reduced-motion:reduce){*{transition:none!important;scroll-behavior:auto!important}.card:hover{transform:none}}
`;

// 共享样式外链（不再逐页内联，574 页共用一份浏览器缓存）；内容哈希做缓存失效。
const THEME_CSS = fs.readFileSync(path.join(root, 'src', 'site', 'astryx-theme.css'), 'utf8');
const cssHash = (t) => crypto.createHash('sha256').update(t).digest('hex').slice(0, 10);
const THEME_V = cssHash(THEME_CSS);
const SITE_V = cssHash(CSS);

function head({ title, description, url, image, robots, prefix = '' }) {
  return `<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">
<meta name="theme-color" media="(prefers-color-scheme: light)" content="#f1f1f1">
<meta name="theme-color" media="(prefers-color-scheme: dark)" content="#1b1b1b">
<title>${esc(title)}</title>
<meta name="description" content="${esc(description)}">
${robots ? `<meta name="robots" content="${esc(robots)}">` : ''}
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
<link rel="stylesheet" href="${prefix}astryx-theme.css?v=${THEME_V}">
<link rel="stylesheet" href="${prefix}site.css?v=${SITE_V}">`;
}

function cardHtml(p, prefix) {
  const hero = heroOf(p);
  const thumb = hero
    ? `<img class="thumb" src="${esc(hero.startsWith('http') ? hero : prefix + hero)}" alt="" loading="lazy" decoding="async" onerror="this.outerHTML='<div class=thumb-ph>${esc(p.name.slice(0, 1).toUpperCase())}</div>'">`
    : `<div class="thumb-ph">${esc(p.name.slice(0, 1).toUpperCase())}</div>`;
  const stars = p.detail?.stats?.stars;
  return `<article class="card" data-search="${esc(`${p.name} ${p.description} ${p.link} ${(p.tags || []).join(' ')}`.toLowerCase())}">
    <a href="${prefix}projects/${esc(p.slug)}/">${thumb}</a>
    <div class="body">
      <p class="say">${esc(p.description)}</p>
      <h3><a href="${prefix}projects/${esc(p.slug)}/">${esc(p.name)}</a></h3>
      <div class="meta">${iconChips(p, prefix)}<span class="src">${esc(p.from)}</span>${stars != null ? ` <span class="src">★ ${fmtNum(stars)}</span>` : ''}</div>
    </div>
  </article>`;
}

// ---- 列表页 ----
const sections = visibleCats.map((c, idx) => {
  const entries = byCat.get(c.id) || [];
  return `<section id="cat-${idx}" data-title="${esc(c.label)}">
    <h2>${esc(c.label)} <small>${entries.length} 个</small></h2>
    <div class="grid">${entries.map((p) => cardHtml(p, '')).join('\n')}</div>
  </section>`;
}).join('\n');
// 下拉级联：一级分组 -> 二级分类。前缀分类按「·」前分组，其余单类按用途归组；
// 未归组的新分类自动落入「客户端与其他」，保证新增分类不丢入口。
// 只展示有在架项目的分类（visibleCats，与 sections 索引一致），全下架分类不进导航。
const NAV_GROUPS = [
  ['浏览器扩展', ['browser-extension-all', 'browser-extension-main', 'browser-extension-live']],
  ['篡改猴脚本', ['userscript-all', 'userscript-main', 'userscript-live']],
  ['工具', ['download', 'live-tools', 'up-tools', 'daily-tasks', 'monitoring-push']],
  ['开发与分析', ['development', 'data-analysis', 'related-plugins']],
  ['客户端与其他', ['third-party-clients', 'other']],
];
const groupedIds = new Set(NAV_GROUPS.flatMap(([, ids]) => ids));
for (const c of visibleCats) if (!groupedIds.has(c.id)) NAV_GROUPS.at(-1)[1].push(c.id);
const catIndex = Object.fromEntries(visibleCats.map((c, idx) => [c.id, idx]));
const nav = NAV_GROUPS.map(([group, ids]) => {
  const items = ids.filter((id) => catIndex[id] != null).map((id) => {
    const c = visibleCats[catIndex[id]];
    const sub = c.label.includes(' · ') ? c.label.split(' · ')[1] : c.label;
    return `<a role="menuitem" href="#cat-${catIndex[id]}" data-cat="${catIndex[id]}" data-label="${esc(c.label)}">${esc(sub)}<small>${(byCat.get(id) || []).length}</small></a>`;
  }).join('');
  if (!items) return '';
  return `<div class="cat-group">
    <button type="button" class="cat-btn" aria-haspopup="true" aria-expanded="false">${esc(group)}<span class="caret" aria-hidden="true">▾</span></button>
    <div class="cat-menu" role="menu" aria-label="${esc(group)}">${items}</div>
  </div>`;
}).join('');
const listDesc = `哔哩哔哩的浏览器扩展、油猴脚本和第三方客户端清单。共收录 ${projects.length} 个项目，${total} 个在架${hiddenCount ? `；另有 ${hiddenCount} 个超过 ${STALE_DAYS} 天没更新，先藏起来了，恢复更新会自动回来` : ''}。`;
const indexHtml = `<!DOCTYPE html>
<html lang="zh-CN" data-astryx-theme="neutral">
<head>
${head({ title: 'Awesome Bilibili Extra · 在线清单', description: listDesc, url: `${SITE}/`, image: `${SITE}/og.png` })}
</head>
<body>
<a class="skip" href="#main">跳到项目列表</a>
<div class="topbar">
  <a class="brand" href="./">Awesome <em>Bilibili</em> Extra</a>
  <div class="nav-wrap" id="navWrap">
    <button type="button" class="cat-toggle" id="catToggle" aria-haspopup="true" aria-expanded="false" aria-controls="catNav"><span>分类 <span class="cur" id="catCurrent"></span></span><span class="caret" aria-hidden="true">▾</span></button>
    <nav id="catNav" aria-label="项目分类">${nav}</nav>
  </div>
  <a class="gh" href="https://github.com/degen-era/awesome-bilibili-extra" target="_blank" rel="noopener">GitHub ↗</a>
</div>
<header>
  <p class="eyebrow">哔哩哔哩第三方工具清单</p>
  <h1>给 B 站找个<em>顺手</em>的工具</h1>
  <p class="lede">去广告、下载视频、刷直播、换个客户端看——按用途分好类了，搜一下或者翻分类都行。超过 ${STALE_DAYS} 天没更新的项目先藏起来（现在藏了 ${hiddenCount} 个），恢复更新会自动回来。</p>
  <div class="hero-stats">
    <div><b>${total}</b><span>在架</span></div>
    <div><b>${visibleCats.length}</b><span>分类</span></div>
    <div><b>${projects.length}</b><span>已收录</span></div>
  </div>
</header>
<div class="toolbar" id="toolbar">
  <input id="search" type="search" placeholder="搜一下：下载、去广告、直播…" aria-label="搜索项目" enterkeyhint="search" autocomplete="off" autocapitalize="none" spellcheck="false">
</div>
<main id="main">
${sections}
<p id="empty" class="hidden">没搜到。换个词试试，或者清掉搜索翻分类。</p>
</main>
<footer>数据在 <a href="https://github.com/degen-era/awesome-bilibili-extra">GitHub 仓库</a> 里，站点随仓库更新重新生成。删库、归档的项目会清掉；超过 ${STALE_DAYS} 天没更新的先藏起来，恢复更新再放出来。</footer>
<script>
// 锚点偏移跟随粘性顶栏实际高度
const toolbar=document.querySelector('.topbar');
const syncToolbarH=()=>document.documentElement.style.setProperty('--toolbar-h',toolbar.offsetHeight+'px');
syncToolbarH();addEventListener('resize',syncToolbarH);
// 分类下拉级联：桌面悬停/点击展开，移动端「分类」按钮展开面板 + 分组手风琴
const navWrap=document.getElementById('navWrap'),catNav=document.getElementById('catNav');
const catToggle=document.getElementById('catToggle'),catCurrent=document.getElementById('catCurrent');
const groups=[...catNav.querySelectorAll('.cat-group')];
const isMobile=()=>matchMedia('(max-width:768px)').matches;
const setGroup=(g,open)=>{
  g.classList.toggle('open',open);
  g.querySelector('.cat-btn').setAttribute('aria-expanded',String(open));
};
const closeGroups=(except)=>groups.forEach(g=>{if(g!==except)setGroup(g,false);});
const closePanel=()=>{
  catNav.classList.remove('open');
  catToggle.setAttribute('aria-expanded','false');
  closeGroups();
};
catToggle.addEventListener('click',()=>{
  const open=!catNav.classList.contains('open');
  catNav.classList.toggle('open',open);
  catToggle.setAttribute('aria-expanded',String(open));
  if(!open)closeGroups();
});
groups.forEach(g=>{
  const btn=g.querySelector('.cat-btn'),items=[...g.querySelectorAll('.cat-menu a')];
  btn.addEventListener('click',()=>{
    const open=!g.classList.contains('open');
    closeGroups(g);setGroup(g,open);
  });
  // 桌面悬停展开（触摸/移动端走点击，避免 hover 粘滞）
  g.addEventListener('pointerenter',(e)=>{
    if(e.pointerType==='mouse'&&!isMobile()){closeGroups(g);setGroup(g,true);}
  });
  g.addEventListener('pointerleave',(e)=>{
    if(e.pointerType==='mouse'&&!isMobile()&&!g.contains(document.activeElement))setGroup(g,false);
  });
  btn.addEventListener('keydown',(e)=>{
    if(e.key==='ArrowDown'){e.preventDefault();closeGroups(g);setGroup(g,true);items[0]?.focus();}
    if(e.key==='ArrowRight'||e.key==='ArrowLeft'){
      e.preventDefault();
      const i=groups.indexOf(g),d=e.key==='ArrowRight'?1:-1;
      groups[(i+d+groups.length)%groups.length].querySelector('.cat-btn').focus();
    }
  });
  items.forEach((a,i)=>{
    a.addEventListener('click',()=>{closeGroups();closePanel();});
    a.addEventListener('keydown',(e)=>{
      if(e.key==='ArrowDown'){e.preventDefault();items[(i+1)%items.length].focus();}
      if(e.key==='ArrowUp'){e.preventDefault();items[(i-1+items.length)%items.length].focus();}
      if(e.key==='Home'){e.preventDefault();items[0].focus();}
      if(e.key==='End'){e.preventDefault();items.at(-1).focus();}
      if(e.key==='Tab')closeGroups();
    });
  });
});
document.addEventListener('click',(e)=>{if(!navWrap.contains(e.target))closePanel();});
document.addEventListener('keydown',(e)=>{
  if(e.key!=='Escape')return;
  const open=groups.find(g=>g.classList.contains('open'));
  closePanel();
  if(open)open.querySelector('.cat-btn').focus();
  else if(isMobile())catToggle.focus();
});
addEventListener('resize',()=>{if(!isMobile())closePanel();});
// scrollspy：高亮当前分类与其一级分组，移动端同步「分类」按钮上的当前分类名
const catLinks=[...catNav.querySelectorAll('.cat-menu a')];
const setActive=(idx)=>{
  catLinks.forEach(a=>{
    const on=Number(a.dataset.cat)===idx;
    a.classList.toggle('active',on);
    if(on){a.setAttribute('aria-current','true');catCurrent.textContent='· '+a.dataset.label;}
    else a.removeAttribute('aria-current');
  });
  groups.forEach(g=>g.querySelector('.cat-btn').classList.toggle('active',
    !!g.querySelector('.cat-menu a.active')));
};
const spy=new IntersectionObserver((entries)=>{
  entries.forEach(en=>{
    if(en.isIntersecting)setActive(Number(en.target.id.replace('cat-','')));
  });
},{rootMargin:'-45% 0px -50% 0px'});
document.querySelectorAll('main section[id^="cat-"]').forEach(sec=>spy.observe(sec));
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
  const d = p.detail || {};
  const st = d.stats || {};
  const localShots = (p.assets?.screenshots || []).map((s) => `assets/${s}`);
  const media = [...new Set([
    ...(d.images || []),
    ...localShots,
    ...(d.hero ? [d.hero] : []),
  ])];
  const ogImage = media.find((m) => m.startsWith('http'))
    || (media[0] ? pageUrl + media[0] : `${SITE}/og.png`);

  const mediaHtml = media.length
    ? `<img class="main-img" id="mainImg" src="${esc(media[0])}" alt="${esc(p.name)} 预览图" fetchpriority="high" decoding="async" onerror="this.style.display='none'">
       ${media.length > 1 ? `<div class="thumbs">${media.map((m, i) =>
         `<img src="${esc(m)}" alt="" loading="lazy" decoding="async" class="${i === 0 ? 'on' : ''}" onclick="document.getElementById('mainImg').src=this.src;document.querySelectorAll('.thumbs img').forEach(x=>x.classList.remove('on'));this.classList.add('on')" onerror="this.remove()">`).join('')}</div>` : ''}`
    : `<div class="ph"><div class="big">${esc(p.name.slice(0, 1).toUpperCase())}</div><div class="sub">${esc(p.description)}</div></div>`;

  const statItems = p.from === 'greasyfork'
    ? [['总安装量', fmtNum(st.totalInstalls)], ['评分', st.rating != null ? `${st.rating}% 好评` : '—'],
       ['版本', st.version || '—'], ['最近更新', st.pushedAt || '—']]
    : [['Star', fmtNum(st.stars)], ['Fork', fmtNum(st.forks)],
       ['主要语言', st.language || '—'], ['许可证', st.license || '—'],
       ['最近更新', st.pushedAt || '—'],
       ['最新版本', st.latestRelease?.tag || '—']];
  const hasStats = statItems.some(([, v]) => v !== '—');

  const topics = [...(st.topics || []), ...(p.tags || [])];
  const buttons = [];
  if (p.from === 'greasyfork') {
    buttons.push(`<a class="btn primary" href="${esc(p.url)}" target="_blank" rel="noopener">在 GreasyFork 安装</a>`);
    if (st.supportUrl) buttons.push(`<a class="btn" href="${esc(st.supportUrl)}" target="_blank" rel="noopener">支持 / 反馈</a>`);
  } else {
    if (st.latestRelease?.url)
      buttons.push(`<a class="btn primary" href="${esc(st.latestRelease.url)}" target="_blank" rel="noopener">下载最新版 ${esc(st.latestRelease.tag)}</a>`);
    buttons.push(`<a class="btn${st.latestRelease?.url ? '' : ' primary'}" href="${esc(p.url)}" target="_blank" rel="noopener">GitHub 仓库</a>`);
    if (st.homepage)
      buttons.push(`<a class="btn" href="${esc(st.homepage)}" target="_blank" rel="noopener">官网</a>`);
  }

  const summaryParas = (d.summary || '')
    .split(/\n{2,}/).filter(Boolean)
    .map((t) => `<p>${esc(t)}</p>`).join('\n');
  const features = (d.features || []).length
    ? `<div class="panel"><h2>能做什么</h2><ul class="feat">${d.features.map((f) => `<li>${esc(f)}</li>`).join('\n')}</ul></div>` : '';
  const install = d.install
    ? `<div class="panel"><h2>${esc(d.install.title || '怎么装')}</h2>
       ${d.install.text ? `<p>${esc(d.install.text)}</p>` : ''}
       ${d.install.code ? `<pre>${esc(d.install.code)}</pre>` : ''}
       <p>细节看<a href="${esc(p.url)}" target="_blank" rel="noopener">原项目的说明</a>。</p></div>` : '';
  const gallery = media.length > 1
    ? `<div class="panel gallery"><h2>截图</h2>${media.map((m) =>
        `<img src="${esc(m)}" alt="${esc(p.name)} 预览图" loading="lazy" decoding="async" onerror="this.remove()">`).join('\n')}</div>` : '';

  const rows = [
    ['分类', esc(p.categoryLabel)],
    ['来源', p.from === 'greasyfork' ? 'GreasyFork' : 'GitHub'],
    ['原项目', `<a href="${esc(p.url)}" target="_blank" rel="noopener">${esc(p.link)}</a>`],
    ['语言/平台', iconChips(p, '../../') || '—'],
    ...(st.license ? [['许可证', esc(st.license)]] : []),
    ...(st.createdAt ? [['项目创建', esc(st.createdAt)]] : []),
    ...(st.pushedAt ? [['最近更新', esc(relDate(st.pushedAt))]] : []),
    ...(st.latestRelease ? [['最新版本', `${esc(st.latestRelease.tag)}${st.latestRelease.publishedAt ? `（${esc(st.latestRelease.publishedAt)}）` : ''}`]] : []),
    ...(st.author ? [['作者', esc(st.author)]] : []),
    ['状态', esc(p.status)],
    ['在清单里', p.stale ? `已隐藏（超过 ${STALE_DAYS} 天没更新）` : '显示中'],
    ...(p.addedAt ? [['收录日期', esc(p.addedAt)]] : []),
    ...(d.fetchedAt ? [['数据更新', esc(d.fetchedAt)]] : []),
  ].map(([k, v]) => `<tr><th>${k}</th><td>${v}</td></tr>`).join('\n');

  const related = (byCat.get(p.category) || []).filter((x) => x.slug !== p.slug)
    .sort((a, b) => (b.detail?.stats?.stars || 0) - (a.detail?.stats?.stars || 0)).slice(0, 6);

  const nextList = related.length
    ? `<h2 class="chap">同分类的其他项目</h2><div class="next-list">${related.map((r, i) =>
        `<a href="../${esc(r.slug)}/"><span class="no">${i + 1}</span><span class="nm">${esc(r.name)}</span><span class="ds">${esc(r.description)}</span><span class="arr" aria-hidden="true">→</span></a>`).join('\n')}</div>` : '';
  return `<!DOCTYPE html>
<html lang="zh-CN" data-astryx-theme="neutral">
<head>
${head({ title: `${p.name} · Awesome Bilibili Extra`, description: p.description, url: pageUrl, image: ogImage, robots: p.stale ? 'noindex' : undefined, prefix: '../../' })}
</head>
<body>
<a class="skip" href="#main">跳到项目详情</a>
<div class="topbar">
  <a class="brand" href="../../">Awesome <em>Bilibili</em> Extra</a>
  <a class="gh" href="../../">← 全部项目</a>
</div>
<article class="article" id="main">
<p class="crumb"><a href="../../">全部项目</a> / ${esc(p.categoryLabel)}</p>
<p class="eyebrow">${esc(p.categoryLabel)}</p>
<h1>${esc(p.name)}</h1>
<p class="slug">${esc(p.link)}</p>
${p.stale ? `<div class="stale-banner" role="note"><strong>先藏起来了。</strong>这个项目已经 ${p.staleDays} 天没更新（最后一次是 ${esc(p.lastUpdate)}），所以不在清单里显示。作者恢复更新后会自动回来。下面是藏起来之前抓到的数据。</div>` : ''}
<div class="say-box"><p class="lbl">干什么的</p><p>${esc(p.description)}</p></div>
${summaryParas ? `<div class="lede-def">${summaryParas}</div>` : ''}
<div class="know"><p class="lbl">基本情况</p><div>${iconChips(p, '../../')}${topics.slice(0, 8).map((t) => `<span class="chip">${esc(t)}</span>`).join('')}${hasStats ? statItems.filter(([, v]) => v !== '—').map(([k, v]) => `<span class="chip">${esc(k)} ${esc(v)}</span>`).join('') : ''}</div></div>
<figure class="media-fig">${mediaHtml}<figcaption>${esc(p.name)} 的截图</figcaption></figure>
${features.replace('class="panel"', 'class="chap-block"').replace('<h2>', '<h2 class="chap">')}
${install.replace('class="panel"', 'class="chap-block"').replace('<h2>', '<h2 class="chap">')}
${gallery.replace('class="panel gallery"', 'class="chap-block gallery"').replace('<h2>', '<h2 class="chap">')}
<h2 class="chap">项目信息</h2>
<table class="meta">${rows}</table>
${nextList}
<h2 class="chap">去原项目看看</h2>
<div class="ext-links">${buttons.join('\n')}</div>
</article>
<div class="mobile-cta">${buttons[0] || ''}</div>
<footer><a href="../../">← 回清单</a> · 这里的数据抓自原项目，定期刷新</footer>
</body>
</html>
`;
}

const siteDir = path.join(root, '_site');
fs.rmSync(siteDir, { recursive: true, force: true });
fs.mkdirSync(siteDir, { recursive: true });
fs.writeFileSync(path.join(siteDir, 'index.html'), indexHtml);
fs.writeFileSync(path.join(siteDir, 'site.css'), CSS);
fs.writeFileSync(path.join(siteDir, 'astryx-theme.css'), THEME_CSS);
// sitemap 只收在架项目（下架页 noindex，不进 sitemap）；robots 指向它。
const sitemapUrls = [`${SITE}/`, ...visible.map((p) => `${SITE}/projects/${p.slug}/`)];
fs.writeFileSync(path.join(siteDir, 'sitemap.xml'),
  `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${sitemapUrls.map((u) => `  <url><loc>${esc(u)}</loc></url>`).join('\n')}\n</urlset>\n`);
fs.writeFileSync(path.join(siteDir, 'robots.txt'), `User-agent: *\nAllow: /\nSitemap: ${SITE}/sitemap.xml\n`);
fs.writeFileSync(path.join(siteDir, '404.html'), `<!DOCTYPE html>
<html lang="zh-CN" data-astryx-theme="neutral">
<head>
${head({ title: '没找到这个页面 · Awesome Bilibili Extra', description: '这个地址没有对应的项目，可能已经删掉或改名了。', url: `${SITE}/404.html`, image: `${SITE}/og.png`, robots: 'noindex', prefix: '/' })}
</head>
<body>
<header>
  <p class="eyebrow">404</p>
  <h1>没找到这个页面</h1>
  <p class="lede">这个地址没有对应的项目，可能已经删掉、归档清掉，或者改名了。回清单搜一下试试。</p>
  <p style="margin-top:1.4rem"><a class="btn primary" style="display:inline-flex;padding:.75rem 1.4rem" href="/">回清单</a></p>
</header>
</body>
</html>
`);
fs.writeFileSync(path.join(siteDir, 'CNAME'), 'bilibili.devs.dev\n');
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
console.log(`built _site: index (${total} visible, ${hiddenCount} stale-hidden) + ${projects.length} detail pages`);
