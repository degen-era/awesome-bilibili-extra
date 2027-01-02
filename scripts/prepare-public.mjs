// 构建前把仓库资产拷进 public/（Next 静态导出原样带到 out/）：
// og.png、svg 徽标、各项目 assets、CNAME。public/ 是生成目录，不进 git。
import fs from 'node:fs';
import path from 'node:path';

const root = process.cwd();
const pub = path.join(root, 'public');
fs.rmSync(pub, { recursive: true, force: true });
fs.mkdirSync(pub, { recursive: true });

const og = path.join(root, 'assets', 'og.png');
if (fs.existsSync(og)) fs.copyFileSync(og, path.join(pub, 'og.png'));
const icons = path.join(root, 'assets', 'icons');
if (fs.existsSync(icons)) fs.cpSync(icons, pub, { recursive: true });
const svg = path.join(root, 'svg');
if (fs.existsSync(svg)) fs.cpSync(svg, path.join(pub, 'svg'), { recursive: true });
fs.writeFileSync(path.join(pub, 'CNAME'), 'bilibili.devs.dev\n');

let copied = 0;
for (const entry of fs.readdirSync(path.join(root, 'projects'), { withFileTypes: true })) {
  if (!entry.isDirectory() || entry.name.startsWith('_')) continue;
  const src = path.join(root, 'projects', entry.name, 'assets');
  if (!fs.existsSync(src)) continue;
  const files = fs.readdirSync(src).filter((f) => f !== '.gitkeep');
  if (!files.length) continue;
  const dest = path.join(pub, 'projects', entry.name, 'assets');
  fs.mkdirSync(dest, { recursive: true });
  for (const f of files) {
    fs.copyFileSync(path.join(src, f), path.join(dest, f));
    copied++;
  }
}
console.log(`prepared public/: og.png, icons, svg/, CNAME, ${copied} project asset files`);
