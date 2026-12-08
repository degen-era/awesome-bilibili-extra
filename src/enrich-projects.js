// 为详情页抓取填充数据，写入各项目 project.json 的 detail 字段（无第三方依赖，Node >= 18）。
// 数据来源: GitHub REST API（仓库元数据 + README + 最新 Release）、GreasyFork API。
// 图片不下载，热链仓库 OG 图与 README 图片（避免 574 个项目把仓库撑大；
// OG 图由 GitHub 动态生成、URL 稳定，README 图失效时页面 onerror 自动隐藏）。
//
// 用法:
//   node src/enrich-projects.js <slug...>        只抓指定项目（强制刷新）
//   node src/enrich-projects.js --all            全量（跳过 --stale-days 内已抓的）
//   node src/enrich-projects.js --all --force    全量强制刷新
//   node src/enrich-projects.js --limit 50       只抓前 N 个待更新项目
// 环境变量: GITHUB_TOKEN / GH_TOKEN（可选，带上可把限额从 60/时 提到 5000/时；
//           全量约 538 个 GitHub 项目 × 3 请求，务必带 token，Actions 里自动有）
const fs = require('fs');
const path = require('path');

const root = process.cwd();
const args = process.argv.slice(2);
const opt = { all: false, force: false, limit: Infinity, staleDays: 7, slugs: [] };
for (let i = 0; i < args.length; i++) {
  const a = args[i];
  if (a === '--all') opt.all = true;
  else if (a === '--force') opt.force = true;
  else if (a === '--limit') opt.limit = Number(args[++i]);
  else if (a === '--stale-days') opt.staleDays = Number(args[++i]);
  else opt.slugs.push(a);
}
if (!opt.all && !opt.slugs.length) {
  console.error('用法: node src/enrich-projects.js <slug...> | --all [--force] [--limit N] [--stale-days N]');
  process.exit(1);
}

const token = process.env.GITHUB_TOKEN || process.env.GH_TOKEN || '';
const UA = { 'User-Agent': 'awesome-bilibili-extra-enrich' };

async function getJson(url, headers = {}) {
  const res = await fetch(url, { headers: { ...UA, ...headers } });
  if (res.status === 404) return null;
  if (!res.ok) throw new Error(`${res.status} ${url}`);
  return res.json();
}
async function gh(pathname, raw = false) {
  const headers = { Accept: raw ? 'application/vnd.github.raw' : 'application/vnd.github+json' };
  if (token) headers.Authorization = `Bearer ${token}`;
  const res = await fetch(`https://api.github.com${pathname}`, { headers: { ...UA, ...headers } });
  if (res.status === 404) return null;
  if (!res.ok) throw new Error(`GitHub ${res.status} ${pathname}`);
  return raw ? res.text() : res.json();
}

// ---------- README 解析 ----------
const BADGE_RE = /(shields\.io|badge|badgen|codecov|coveralls|travis|circleci|appveyor|github\.com\/[^/]+\/[^/]+\/actions|visitor|star-history|contrib\.rocks|\.svg(\?|$))/i;

function cleanMd(s) {
  return String(s || '')
    .replace(/<!--[\s\S]*?-->/g, '')
    .replace(/!\[[^\]]*\]\([^)]*\)/g, '')
    .replace(/<img[^>]*>/gi, '')
    .replace(/\[([^\]]+)\]\([^)]*\)/g, '$1')
    .replace(/<[^>]+>/g, '')
    .replace(/[*_`~>#]/g, '')
    .replace(/\s+/g, ' ')
    .trim();
}

function resolveImg(url, owner, repo, branch) {
  url = String(url || '').trim().replace(/^<|>$/g, '');
  if (!url || url.startsWith('data:')) return null;
  if (/^https?:\/\//i.test(url)) {
    // github.com/.../blob/... 页面链接转 raw
    const m = url.match(/^https:\/\/github\.com\/([^/]+)\/([^/]+)\/blob\/([^/]+)\/(.+)$/);
    if (m) return `https://raw.githubusercontent.com/${m[1]}/${m[2]}/${m[3]}/${m[4]}`;
    return url;
  }
  const rel = url.replace(/^\.\//, '').replace(/^\//, '');
  return `https://raw.githubusercontent.com/${owner}/${repo}/${branch}/${rel}`;
}

function parseReadme(md, owner, repo, branch) {
  const out = { summary: '', features: [], install: null, images: [] };
  if (!md) return out;
  const text = md.replace(/\r\n/g, '\n');

  // 图片：markdown + <img>，过滤徽标，只留位图
  const imgUrls = [];
  for (const m of text.matchAll(/!\[[^\]]*\]\(([^)\s]+)[^)]*\)/g)) imgUrls.push(m[1]);
  for (const m of text.matchAll(/<img[^>]+src=["']([^"']+)["']/gi)) imgUrls.push(m[1]);
  const seen = new Set();
  for (const u of imgUrls) {
    const abs = resolveImg(u, owner, repo, branch);
    if (!abs || seen.has(abs) || BADGE_RE.test(abs)) continue;
    if (!/\.(png|jpe?g|gif|webp)(\?|$)/i.test(abs)) continue;
    seen.add(abs);
    out.images.push(abs);
    if (out.images.length >= 6) break;
  }

  // 按标题切段（保留层级，取段落时把更深层子段一并纳入）
  const sections = [];
  let cur = { title: '', level: 0, lines: [] };
  for (const line of text.split('\n')) {
    const h = line.match(/^(#{1,4})\s+(.*)$/);
    if (h) { sections.push(cur); cur = { title: cleanMd(h[2]), level: h[1].length, lines: [] }; }
    else cur.lines.push(line);
  }
  sections.push(cur);
  const sectionLines = (idx) => {
    const lines = [...sections[idx].lines];
    for (let i = idx + 1; i < sections.length && sections[i].level > sections[idx].level; i++) {
      lines.push(`**${sections[i].title}**`, ...sections[i].lines);
    }
    return lines;
  };

  // 简介：开头段落里前几段有实质内容的文字
  const paras = [];
  for (const sec of sections.slice(0, 3)) {
    for (const block of sec.lines.join('\n').split(/\n\s*\n/)) {
      const t = cleanMd(block.replace(/^[-*+]\s+/gm, ''));
      if (t.length >= 20 && !/^(https?:\/\/|www\.)/.test(t)) paras.push(t);
      if (paras.join(' ').length > 500) break;
    }
    if (paras.join(' ').length > 500) break;
  }
  out.summary = paras.join('\n\n').slice(0, 800);

  // 功能特性：标题含关键词的段落里的列表项
  const featIdx = sections.findIndex((s) => /(功能|特性|特点|亮点|features?|highlights?)/i.test(s.title));
  if (featIdx >= 0) {
    for (const line of sectionLines(featIdx)) {
      const m = line.match(/^\s*(?:[-*+]|\d+[.)])\s+(?:\[[ x]\]\s*)?(.+)$/);
      if (!m) continue;
      const t = cleanMd(m[1]);
      if (t.length >= 2 && t.length <= 160) out.features.push(t);
      if (out.features.length >= 10) break;
    }
  }

  // 安装/使用：标题含关键词的段落，取说明文字 + 第一个代码块
  const instIdx = sections.findIndex((s) =>
    /(安装|下载|使用|部署|快速开始|install|usage|getting started|download)/i.test(s.title));
  if (instIdx >= 0) {
    const instSec = sections[instIdx];
    const body = sectionLines(instIdx).join('\n');
    const code = (body.match(/```[^\n]*\n([\s\S]*?)```/) || [])[1]?.trim().slice(0, 600) || '';
    const txt = cleanMd(body.replace(/```[\s\S]*?```/g, '')).slice(0, 500);
    if (txt || code) out.install = { title: instSec.title, text: txt, code };
  }
  return out;
}

// ---------- 单项目抓取 ----------
async function enrichGithub(p) {
  const [owner, repo] = p.link.split('/');
  const meta = await gh(`/repos/${owner}/${repo}`);
  if (!meta) throw new Error('仓库不存在（可能已删库/私有化）');
  const branch = meta.default_branch || 'main';
  const [readme, release] = await Promise.all([
    gh(`/repos/${owner}/${repo}/readme`, true).catch(() => null),
    gh(`/repos/${owner}/${repo}/releases/latest`).catch(() => null),
  ]);
  const parsed = parseReadme(readme, owner, repo, branch);
  return {
    fetchedAt: new Date().toISOString().slice(0, 10),
    hero: `https://opengraph.githubassets.com/1/${owner}/${repo}`,
    images: parsed.images,
    summary: parsed.summary || meta.description || '',
    features: parsed.features,
    install: parsed.install,
    stats: {
      stars: meta.stargazers_count,
      forks: meta.forks_count,
      openIssues: meta.open_issues_count,
      language: meta.language || null,
      license: meta.license?.spdx_id && meta.license.spdx_id !== 'NOASSERTION'
        ? meta.license.spdx_id : null,
      topics: meta.topics || [],
      homepage: meta.homepage || null,
      createdAt: meta.created_at?.slice(0, 10) || null,
      pushedAt: meta.pushed_at?.slice(0, 10) || null,
      archived: !!meta.archived,
      ownerAvatar: meta.owner?.avatar_url || null,
      latestRelease: release ? {
        tag: release.tag_name,
        publishedAt: release.published_at?.slice(0, 10) || null,
        url: release.html_url,
      } : null,
    },
  };
}

async function enrichGreasyfork(p) {
  const meta = await getJson(`https://api.greasyfork.org/en/scripts/${p.link}.json`);
  if (!meta) throw new Error('GreasyFork 脚本不存在');
  return {
    fetchedAt: new Date().toISOString().slice(0, 10),
    hero: null,
    images: [],
    summary: meta.description || '',
    features: [],
    install: null,
    stats: {
      totalInstalls: meta.total_installs ?? null,
      dailyInstalls: meta.daily_installs ?? null,
      rating: meta.fan_score != null ? Number(meta.fan_score) : null,
      goodRatings: meta.good_ratings ?? null,
      version: meta.version || null,
      createdAt: meta.created_at?.slice(0, 10) || null,
      pushedAt: meta.code_updated_at?.slice(0, 10) || null,
      author: meta.users?.[0]?.name || null,
      supportUrl: meta.support_url || null,
    },
  };
}

// ---------- 主流程 ----------
async function main() {
  const projDir = path.join(root, 'projects');
  let targets = [];
  for (const entry of fs.readdirSync(projDir, { withFileTypes: true })) {
    if (!entry.isDirectory() || entry.name.startsWith('_')) continue;
    if (!opt.all && !opt.slugs.includes(entry.name)) continue;
    const file = path.join(projDir, entry.name, 'project.json');
    const p = JSON.parse(fs.readFileSync(file, 'utf8'));
    const fetched = p.detail?.fetchedAt;
    const stale = !fetched
      || (Date.now() - Date.parse(fetched)) > opt.staleDays * 86400e3;
    if (opt.all && !opt.force && !stale) continue;
    targets.push({ slug: entry.name, file, p });
  }
  targets = targets.slice(0, opt.limit);
  console.log(`待抓取 ${targets.length} 个项目${token ? '（带 token）' : '（无 token，注意限额）'}`);

  let ok = 0;
  const failures = [];
  const queue = [...targets];
  async function worker() {
    while (queue.length) {
      const { slug, file, p } = queue.shift();
      try {
        p.detail = p.from === 'greasyfork' ? await enrichGreasyfork(p) : await enrichGithub(p);
        fs.writeFileSync(file, JSON.stringify(p, null, 2) + '\n');
        ok++;
        console.log(`ok ${slug}`);
      } catch (e) {
        failures.push(`${slug}: ${e.message}`);
        console.error(`FAIL ${slug}: ${e.message}`);
      }
    }
  }
  await Promise.all(Array.from({ length: 4 }, worker));
  console.log(`完成: 成功 ${ok}，失败 ${failures.length}`);
  if (failures.length) process.exitCode = 1;
}

main();
