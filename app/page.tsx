import type { Metadata } from 'next';
import { Heading } from '@astryxdesign/core/Heading';
import { Text } from '@astryxdesign/core/Text';
import CategoryNav, { type NavGroup } from '../components/CategoryNav';
import ProjectList from '../components/ProjectList';
import {
  SITE,
  STALE_DAYS,
  byCat,
  hiddenCount,
  listItems,
  projects,
  visible,
  visibleCats,
} from '../lib/projects';

const total = visible.length;
const listDesc = `哔哩哔哩的浏览器扩展、油猴脚本和第三方客户端清单。共收录 ${projects.length} 个项目，${total} 个在架${hiddenCount ? `；另有 ${hiddenCount} 个超过 ${STALE_DAYS} 天没更新，先藏起来了，恢复更新会自动回来` : ''}。`;

export const metadata: Metadata = {
  title: 'Awesome Bilibili Extra · 在线清单',
  description: listDesc,
  alternates: { canonical: `${SITE}/` },
  openGraph: {
    type: 'website',
    siteName: 'Awesome Bilibili Extra',
    title: 'Awesome Bilibili Extra · 在线清单',
    description: listDesc,
    url: `${SITE}/`,
    images: [{ url: `${SITE}/og.png`, alt: 'Awesome Bilibili Extra：哔哩哔哩第三方工具清单' }],
  },
  twitter: {
    title: 'Awesome Bilibili Extra · 在线清单',
    description: listDesc,
    images: [{ url: `${SITE}/og.png`, alt: 'Awesome Bilibili Extra：哔哩哔哩第三方工具清单' }],
  },
};

// 下拉级联：一级分组 -> 二级分类。前缀分类按「·」前分组，其余单类按用途归组；
// 未归组的新分类自动落入「客户端与其他」，保证新增分类不丢入口。
// 只展示有在架项目的分类，全下架分类不进导航。
const NAV_GROUPS: [string, string[]][] = [
  ['浏览器扩展', ['browser-extension-all', 'browser-extension-main', 'browser-extension-live']],
  ['篡改猴脚本', ['userscript-all', 'userscript-main', 'userscript-live']],
  ['工具', ['download', 'live-tools', 'up-tools', 'daily-tasks', 'monitoring-push']],
  ['开发与分析', ['development', 'data-analysis', 'related-plugins']],
  ['客户端与其他', ['third-party-clients', 'other']],
];

function navGroups(): NavGroup[] {
  const groups = NAV_GROUPS.map(([label, ids]) => [label, [...ids]] as [string, string[]]);
  const grouped = new Set(groups.flatMap(([, ids]) => ids));
  for (const c of visibleCats)
    if (!grouped.has(c.id)) groups[groups.length - 1][1].push(c.id);
  const catIndex = Object.fromEntries(visibleCats.map((c, idx) => [c.id, idx]));
  return groups
    .map(([label, ids]) => ({
      label,
      items: ids
        .filter((id) => catIndex[id] != null)
        .map((id) => {
          const c = visibleCats[catIndex[id]];
          return {
            idx: catIndex[id],
            label: c.label,
            sub: c.label.includes(' · ') ? c.label.split(' · ')[1] : c.label,
            count: (byCat.get(id) || []).length,
          };
        }),
    }))
    .filter((g) => g.items.length);
}

export default function HomePage() {
  const ldJson = JSON.stringify({
    '@context': 'https://schema.org',
    '@type': 'WebSite',
    name: 'Awesome Bilibili Extra',
    url: `${SITE}/`,
    description: listDesc,
    inLanguage: 'zh-CN',
    potentialAction: {
      '@type': 'SearchAction',
      target: `${SITE}/?q={search_term_string}`,
      'query-input': 'required name=search_term_string',
    },
  }).replace(/</g, '\\u003c');
  return (
    <>
      <script
        type="application/ld+json"
        // 构建期生成的站点结构化数据
        dangerouslySetInnerHTML={{ __html: ldJson }}
      />
      <a className="skip" href="#main">
        跳到项目列表
      </a>
      <div className="topbar" role="navigation" aria-label="站点导航">
        <a className="brand" href="/">
          Awesome <em>Bilibili</em> Extra
        </a>
        <CategoryNav groups={navGroups()} />
        <a
          className="gh"
          href="https://github.com/degen-era/awesome-bilibili-extra"
          target="_blank"
          rel="noopener"
        >
          GitHub ↗
        </a>
      </div>
      <header>
        <p className="eyebrow">哔哩哔哩第三方工具清单</p>
        <Heading level={1}>
          给 B 站找个<em>顺手</em>的工具
        </Heading>
        <Text as="p" type="large" color="secondary">
          去广告、下载视频、刷直播、换个客户端看——按用途分好类了，搜一下或者翻分类都行。超过{' '}
          {STALE_DAYS} 天没更新的项目先藏起来（现在藏了 {hiddenCount}{' '}
          个），恢复更新会自动回来。
        </Text>
        <div className="hero-stats">
          <div>
            <b>{total}</b>
            <span>在架</span>
          </div>
          <div>
            <b>{visibleCats.length}</b>
            <span>分类</span>
          </div>
          <div>
            <b>{projects.length}</b>
            <span>已收录</span>
          </div>
        </div>
      </header>
      <ProjectList cats={visibleCats} items={listItems} />
      <footer>
        数据在{' '}
        <a href="https://github.com/degen-era/awesome-bilibili-extra" target="_blank" rel="noopener">
          GitHub 仓库
        </a>{' '}
        里，站点随仓库更新重新生成。删库、归档的项目会清掉；超过 {STALE_DAYS}{' '}
        天没更新的先藏起来，恢复更新再放出来。本站与哔哩哔哩官方无关联，使用收录项目请先看{' '}
        <a
          href="https://github.com/degen-era/awesome-bilibili-extra/blob/main/USAGE.md"
          target="_blank"
          rel="noopener"
        >
          负责任使用条款
        </a>
        。
      </footer>
    </>
  );
}
