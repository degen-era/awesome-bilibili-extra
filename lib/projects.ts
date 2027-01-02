// 构建期数据层：读 projects/<slug>/project.json，判定 90 天下架隐藏。
// 只在服务端（构建时）运行，不进浏览器 bundle；列表页只把在架项目的
// 精简字段传给客户端搜索组件，详情数据留在各自的静态页里。
import fs from 'node:fs';
export { fmtNum, iconSvg, isLogoLike } from './format';
import path from 'node:path';

export const SITE = 'https://bilibili.devs.dev';
export const STALE_DAYS = 90;
const DETAIL_MAX_AGE_DAYS = 21;
// SITE_BUILD_DATE 可覆盖构建日（YYYY-MM-DD），便于复现/测试判定结果。
export const BUILD_TIME = process.env.SITE_BUILD_DATE
  ? Date.parse(process.env.SITE_BUILD_DATE)
  : Date.now();

const FROM_LINK: Record<string, string> = {
  github: 'https://github.com/',
  greasyfork: 'https://greasyfork.org/zh-CN/scripts/',
};

export interface ProjectDetail {
  fetchedAt?: string;
  hero?: string;
  images?: string[];
  summary?: string;
  features?: string[];
  install?: { title?: string; text?: string; code?: string };
  stats?: {
    stars?: number;
    forks?: number;
    language?: string;
    license?: string;
    topics?: string[];
    homepage?: string;
    createdAt?: string;
    pushedAt?: string;
    author?: string;
    totalInstalls?: number;
    rating?: number;
    version?: string;
    supportUrl?: string;
    latestRelease?: { tag: string; publishedAt?: string; url?: string };
  };
}

export interface Project {
  slug: string;
  name: string;
  link: string;
  from: string;
  description: string;
  category: string;
  categoryLabel: string;
  icons?: string[];
  tags?: string[];
  status: string;
  addedAt?: string | null;
  staleExempt?: boolean;
  assets?: { icon?: string | null; screenshots?: string[] };
  showcase?: {
    intro?: string;
    captions: string[];
    features: string[];
    install: string;
    downloadUrl?: string;
  };
  detail?: ProjectDetail;
  url: string;
  stale: boolean;
  lastUpdate: string | null;
  staleDays: number | null;
}

export interface Category {
  id: string;
  label: string;
}

// 下架判定口径与旧生成器一致：上游最后更新距构建日 > STALE_DAYS 天即隐藏；
// 无 detail/无更新日期、或抓取快照超过 DETAIL_MAX_AGE_DAYS 天一律保留显示，
// 避免数据问题误藏；project.json 设 "staleExempt": true 可豁免。
function staleInfo(p: Project) {
  const st = p.detail?.stats || {};
  const dates = [st.pushedAt, st.latestRelease?.publishedAt]
    .filter((d): d is string => !!d && !Number.isNaN(Date.parse(d)))
    .sort();
  const lastUpdate = dates.length ? dates[dates.length - 1] : null;
  const days = lastUpdate
    ? Math.floor((BUILD_TIME - Date.parse(lastUpdate)) / 86400e3)
    : null;
  const fetchedAt = p.detail?.fetchedAt;
  const dataAge =
    fetchedAt && !Number.isNaN(Date.parse(fetchedAt))
      ? Math.floor((BUILD_TIME - Date.parse(fetchedAt)) / 86400e3)
      : null;
  const stale =
    p.staleExempt !== true &&
    days != null &&
    days > STALE_DAYS &&
    dataAge != null &&
    dataAge <= DETAIL_MAX_AGE_DAYS;
  return { stale, lastUpdate, staleDays: days };
}

const root = process.cwd();

export const categories: Category[] = JSON.parse(
  fs.readFileSync(path.join(root, 'projects', 'categories.json'), 'utf8'),
).categories;
const catLabel = Object.fromEntries(categories.map((c) => [c.id, c.label]));

export const projects: Project[] = fs
  .readdirSync(path.join(root, 'projects'), { withFileTypes: true })
  .filter((e) => e.isDirectory() && !e.name.startsWith('_'))
  .map((e) => {
    const p = JSON.parse(
      fs.readFileSync(path.join(root, 'projects', e.name, 'project.json'), 'utf8'),
    ) as Project;
    p.url = `${FROM_LINK[p.from] || ''}${p.link}`;
    p.categoryLabel = catLabel[p.category] || p.category;
    Object.assign(p, staleInfo(p));
    return p;
  })
  .sort((a, b) => a.name.localeCompare(b.name));

// 列表/搜索/分类计数/同分类推荐只含在架项目；下架项目仅保留详情页直链。
export const visible = projects.filter((p) => !p.stale);
export const hiddenCount = projects.length - visible.length;

export const byCat = new Map<string, Project[]>(categories.map((c) => [c.id, []]));
for (const p of visible) {
  if (!byCat.has(p.category)) byCat.set(p.category, []);
  byCat.get(p.category)!.push(p);
}
// 全部下架的分类不出现在导航与列表中，避免空锚点。
export const visibleCats = categories.filter((c) => (byCat.get(c.id) || []).length);

export function getProject(slug: string): Project | undefined {
  return projects.find((p) => p.slug === slug);
}
// 同名项目（比如好几个都叫 bilibili-downloader）在标题里补上作者，搜索结果才分得清。
const dupNames = new Set(
  [...projects.reduce((m, p) => m.set(p.name, (m.get(p.name) || 0) + 1), new Map<string, number>())]
    .filter(([, n]) => n > 1)
    .map(([name]) => name),
);
export function pageTitle(p: Project): string {
  const owner = p.from === 'github' && p.link.includes('/') ? p.link.split('/')[0] : '';
  const mid = owner && dupNames.has(p.name) ? ` · ${owner}` : '';
  return `${p.name}${mid} · Awesome Bilibili Extra`;
}

export function relatedProjects(p: Project): Project[] {
  return (byCat.get(p.category) || [])
    .filter((x) => x.slug !== p.slug)
    .sort((a, b) => (b.detail?.stats?.stars || 0) - (a.detail?.stats?.stars || 0))
    .slice(0, 6);
}

// 头图：资产图 > detail 抓取的 hero/截图 > 无（占位）。本地资产走
// public/projects/<slug>/assets/（scripts/prepare-public.mjs 构建前拷贝）。
// 站点走 HTTPS，明文 http 图片会被浏览器当混合内容拦掉，直接跳过。
const secureMedia = (u?: string | null): u is string => !!u && !/^http:\/\//i.test(u);
// npm 下载量、CI 状态这类小徽章不是截图，放进 16:9 封面会被裁得只剩几个字。
const isBadge = (u: string) =>
  /(?:nodei\.co|shields\.io|badgen\.net|badge\.fury\.io)/i.test(u);
const usableMedia = (u?: string | null): u is string => secureMedia(u) && !isBadge(u);
export function heroOf(p: Project): string | null {
  if (p.assets?.screenshots?.[0])
    return `/projects/${p.slug}/assets/${p.assets.screenshots[0]}`;
  if (usableMedia(p.detail?.images?.[0])) return p.detail.images[0];
  if (usableMedia(p.detail?.hero)) return p.detail.hero;
  if (p.assets?.icon) return `/projects/${p.slug}/assets/${p.assets.icon}`;
  return null;
}

export function mediaOf(p: Project): string[] {
  const localShots = (p.assets?.screenshots || []).map(
    (s) => `/projects/${p.slug}/assets/${s}`,
  );
  // 人工图集只展示项目提供的截图，避免 README 图标、分享卡与本地截图混排。
  if (p.showcase) return localShots;
  return [
    ...new Set([
      ...(p.detail?.images || []).filter(usableMedia),
      ...localShots,
      ...(usableMedia(p.detail?.hero) ? [p.detail.hero] : []),
    ]),
  ];
}


export function relDate(dateStr?: string) {
  if (!dateStr) return '—';
  const days = Math.floor((BUILD_TIME - Date.parse(dateStr)) / 86400e3);
  const rel =
    days <= 0
      ? '今天'
      : days === 1
        ? '昨天'
        : days < 30
          ? `${days} 天前`
          : days < 365
            ? `${Math.floor(days / 30)} 个月前`
            : `${Math.floor(days / 365)} 年前`;
  return `${dateStr}（${rel}）`;
}


// 列表页传给客户端的精简条目（只含在架项目，不带 detail 全文）。
export interface ListItem {
  slug: string;
  name: string;
  description: string;
  link: string;
  from: string;
  category: string;
  categoryLabel: string;
  icons: string[];
  stars: number | null;
  installs: number | null;
  lang: string | null;
  author: string | null;
  updated: string | null;
  hero: string | null;
}

export const listItems: ListItem[] = visible.map((p) => ({
  slug: p.slug,
  name: p.name,
  description: p.description,
  link: p.link,
  from: p.from,
  category: p.category,
  categoryLabel: p.categoryLabel,
  icons: p.icons || [],
  stars: p.detail?.stats?.stars ?? null,
  installs: p.detail?.stats?.totalInstalls ?? null,
  lang: p.detail?.stats?.language ?? null,
  author: p.detail?.stats?.author ?? null,
  updated: p.lastUpdate,
  hero: heroOf(p),
}));
