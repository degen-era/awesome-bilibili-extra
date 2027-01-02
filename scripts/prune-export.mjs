// 静态导出后清理：本站全部用普通 <a> 整页跳转，不用 Next 客户端导航，
// 每页附带的 RSC .txt 载荷（574 份）用不上，删掉省一半部署体积；
// hydration 靠 HTML 内嵌载荷，不受影响。404 只留根 404.html（Pages 约定）。
import fs from 'node:fs';
import path from 'node:path';

const out = path.join(process.cwd(), 'out');
let removed = 0;
let bytes = 0;
function walk(dir) {
  for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
    const p = path.join(dir, e.name);
    if (e.isDirectory()) walk(p);
    else if (e.name.endsWith('.txt') && e.name !== 'robots.txt') {
      bytes += fs.statSync(p).size;
      fs.rmSync(p);
      removed++;
    }
  }
}
walk(out);
// 项目资产里有一批没被任何页面用到的图（例如本地 icon 被外链截图/分享卡盖住），
// 导出后按页面、脚本、样式里实际出现的路径清理，部署体积能小一截。
const used = new Set();
function collectRefs(file) {
  const text = fs.readFileSync(file, 'utf8');
  for (const m of text.matchAll(/\/projects\/[^"'\s)\\]+\/assets\/[^"'\s)\\,]+/g)) {
    try {
      used.add(decodeURIComponent(m[0]));
    } catch {
      used.add(m[0]);
    }
  }
}
function scan(dir, exts) {
  for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
    const p = path.join(dir, e.name);
    if (e.isDirectory()) scan(p, exts);
    else if (exts.some((x) => e.name.endsWith(x))) collectRefs(p);
  }
}
scan(out, ['.html']);
scan(path.join(out, '_next'), ['.js', '.css']);
let assetsRemoved = 0;
let assetBytes = 0;
const projDir = path.join(out, 'projects');
if (fs.existsSync(projDir)) {
  for (const slug of fs.readdirSync(projDir)) {
    const dir = path.join(projDir, slug, 'assets');
    if (!fs.existsSync(dir)) continue;
    for (const f of fs.readdirSync(dir)) {
      const rel = `/projects/${slug}/assets/${f}`;
      if (used.has(rel)) continue;
      assetBytes += fs.statSync(path.join(dir, f)).size;
      fs.rmSync(path.join(dir, f));
      assetsRemoved++;
    }
    if (!fs.readdirSync(dir).length) fs.rmdirSync(dir);
  }
}
console.log(
  `pruned export: removed ${assetsRemoved} unreferenced project assets (${(assetBytes / 1048576).toFixed(1)}MB)`,
);
for (const dup of ['404', '_not-found']) {
  const p = path.join(out, dup);
  if (fs.existsSync(p)) fs.rmSync(p, { recursive: true, force: true });
}
console.log(
  `pruned export: removed ${removed} RSC txt files (${(bytes / 1048576).toFixed(1)}MB)`,
);
