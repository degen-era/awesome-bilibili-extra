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
for (const dup of ['404', '_not-found']) {
  const p = path.join(out, dup);
  if (fs.existsSync(p)) fs.rmSync(p, { recursive: true, force: true });
}
console.log(
  `pruned export: removed ${removed} RSC txt files (${(bytes / 1048576).toFixed(1)}MB)`,
);
