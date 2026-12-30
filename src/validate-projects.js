// 校验 projects/<slug>/project.json 数据集（无第三方依赖）。
// 用法: node src/validate-projects.js [root]
const fs = require('fs');
const path = require('path');

const root = process.argv[2] || process.cwd();
const errors = [];
const err = (m) => errors.push(m);

const categories = JSON.parse(
  fs.readFileSync(path.join(root, 'projects', 'categories.json'), 'utf8')).categories;
const catIds = new Set(categories.map((c) => c.id));
if (catIds.size !== categories.length) err('categories.json: 分类 id 重复');

const KNOWN_ICONS = new Set(['py', 'python', 'node', 'nodejs', 'ts', 'typescript', 'js',
  'javascript', 'jar', 'java', 'springboot', 'spring-boot', 'c#', 'csharp', 'c', 'c++',
  'cplusplus', 'php', 'rust', 'dart', 'sh', 'shell', 'kotlin', 'vue', 'svelte', 'swift',
  'flutter', 'exe', 'cli', 'docker', 'go', 'golang', 'web', 'android', 'linux', 'apple',
  'mac', 'ios', 'css', 'xli']);
const REQUIRED = ['slug', 'name', 'link', 'from', 'description', 'category', 'icons',
  'tags', 'status', 'assets'];
const DATE = /^\d{4}-\d{2}-\d{2}$/;

const slugs = new Map();
const links = new Map();
let count = 0;

for (const entry of fs.readdirSync(path.join(root, 'projects'), { withFileTypes: true })) {
  if (!entry.isDirectory() || entry.name.startsWith('_')) continue;
  const slug = entry.name;
  const file = path.join(root, 'projects', slug, 'project.json');
  if (!fs.existsSync(file)) { err(`${slug}: 缺少 project.json`); continue; }
  let p;
  try { p = JSON.parse(fs.readFileSync(file, 'utf8')); }
  catch (e) { err(`${slug}: project.json 不是合法 JSON (${e.message})`); continue; }
  count++;
  for (const k of REQUIRED) if (!(k in p)) err(`${slug}: 缺少字段 ${k}`);
  if (p.slug !== slug) err(`${slug}: slug 字段 (${p.slug}) 与目录名不一致`);
  if (!/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(slug)) err(`${slug}: slug 格式非法`);
  if (slugs.has(slug)) err(`${slug}: slug 重复`);
  slugs.set(slug, true);
  if (typeof p.name !== 'string' || !p.name.trim()) err(`${slug}: name 为空`);
  if (typeof p.description !== 'string' || !p.description.trim()) err(`${slug}: description 为空`);
  if (!['github', 'greasyfork'].includes(p.from)) err(`${slug}: from 非法 (${p.from})`);
  if (p.from === 'github' && !/^[\w.-]+\/[\w.-]+$/.test(String(p.link)))
    err(`${slug}: github link 应为 owner/repo (${p.link})`);
  if (p.from === 'greasyfork' && !/^\d+$/.test(String(p.link)))
    err(`${slug}: greasyfork link 应为数字 ID (${p.link})`);
  const linkKey = `${p.from}:${String(p.link).toLowerCase()}`;
  if (links.has(linkKey)) err(`${slug}: 链接与 ${links.get(linkKey)} 重复 (${linkKey})`);
  links.set(linkKey, slug);
  if (!catIds.has(p.category)) err(`${slug}: 未知分类 ${p.category}`);
  if (!Array.isArray(p.icons)) err(`${slug}: icons 应为数组`);
  else for (const i of p.icons)
    if (!KNOWN_ICONS.has(String(i).toLowerCase())) err(`${slug}: 未知图标键 ${i}`);
  if (!Array.isArray(p.tags)) err(`${slug}: tags 应为数组`);
  if (!['active', 'archived', 'deprecated'].includes(p.status))
    err(`${slug}: status 非法 (${p.status})`);
  if (p.staleExempt != null && typeof p.staleExempt !== 'boolean')
    err(`${slug}: staleExempt 应为布尔值`);
  for (const k of ['addedAt', 'updatedAt', 'migratedAt'])
    if (p[k] != null && !DATE.test(p[k])) err(`${slug}: ${k} 应为 YYYY-MM-DD 或 null`);
  if (p.detail != null) {
    const d = p.detail;
    if (typeof d !== 'object' || Array.isArray(d)) err(`${slug}: detail 应为对象`);
    else {
      if (d.fetchedAt != null && !DATE.test(d.fetchedAt))
        err(`${slug}: detail.fetchedAt 应为 YYYY-MM-DD`);
      for (const k of ['images', 'features'])
        if (d[k] != null && !Array.isArray(d[k])) err(`${slug}: detail.${k} 应为数组`);
      if (d.summary != null && typeof d.summary !== 'string')
        err(`${slug}: detail.summary 应为字符串`);
    }
  }
  const assetsDir = path.join(root, 'projects', slug, 'assets');
  if (!fs.existsSync(assetsDir)) err(`${slug}: 缺少 assets/ 目录`);
  const a = p.assets || {};
  if ('showcase' in p) {
    const s = p.showcase;
    const text = (v) => typeof v === 'string' && v.trim().length > 0;
    const texts = (v) => Array.isArray(v) && v.length > 0 && v.every(text);
    if (s?.intro !== undefined && !text(s.intro)) err(`${slug}: showcase.intro 应为非空字符串`);
    if (s?.downloadUrl !== undefined && (p.from !== 'github' || !text(s.downloadUrl) ||
        !s.downloadUrl.startsWith('https://') || !URL.canParse(s.downloadUrl)))
      err(`${slug}: showcase.downloadUrl 仅限 GitHub 项目填写有效的 HTTPS 官网下载地址`);
    if (!texts(s?.features) || !text(s?.install))
      err(`${slug}: showcase 需填写功能列表和安装说明`);
    if (!texts(a.screenshots) || !texts(s?.captions) ||
        s.captions.length !== a.screenshots.length)
      err(`${slug}: showcase.captions 要与本地截图一一对应`);
  }
  const refs = [a.icon, ...(Array.isArray(a.screenshots) ? a.screenshots : [])].filter(Boolean);
  for (const ref of refs)
    if (!fs.existsSync(path.join(assetsDir, ref))) err(`${slug}: assets 引用不存在的文件 ${ref}`);
}

if (errors.length) {
  console.error(`校验失败，共 ${errors.length} 个问题:`);
  for (const e of errors.slice(0, 50)) console.error(' -', e);
  process.exit(1);
}
console.log(`校验通过: ${count} 个项目，${categories.length} 个分类，slug/链接无重复`);
