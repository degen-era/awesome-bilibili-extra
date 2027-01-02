import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { Button } from '@astryxdesign/core/Button';
import { Heading } from '@astryxdesign/core/Heading';
import CopyCode from '../../../components/CopyCode';
import DetailGallery from '../../../components/DetailGallery';
import IconChips from '../../../components/IconChips';
import ProjectReadme from '../../../components/ProjectReadme';
import { renderMarkdown } from '../../../lib/markdown.mjs';
import {
  SITE,
  STALE_DAYS,
  fmtNum,
  getProject,
  mediaOf,
  pageTitle,
  projects,
  relatedProjects,
  relDate,
  type Project,
  type ProjectDetail,
} from '../../../lib/projects';

export function generateStaticParams() {
  return projects.map((p) => ({ slug: p.slug }));
}

export async function generateMetadata({
  params,
}: {
  params: Promise<{ slug: string }>;
}): Promise<Metadata> {
  const { slug } = await params;
  const p = getProject(slug);
  if (!p) return {};
  const pageUrl = `${SITE}/projects/${p.slug}/`;
  const media = mediaOf(p);
  const ogImage =
    media.find((m) => m.startsWith('http')) ||
    (media[0] ? SITE + media[0] : `${SITE}/og.png`);
  const title = pageTitle(p);
  return {
    title,
    description: p.description,
    alternates: { canonical: pageUrl },
    robots: p.stale ? { index: false } : undefined,
    openGraph: {
      type: 'website',
      siteName: 'Awesome Bilibili Extra',
      title,
      description: p.description,
      url: pageUrl,
      images: [{ url: ogImage, alt: `${p.name} 预览图` }],
    },
    twitter: { title, description: p.description, images: [{ url: ogImage, alt: `${p.name} 预览图` }] },
  };
}

const STATUS_LABEL: Record<string, string> = {
  active: '活跃',
  archived: '已归档',
  deprecated: '已弃用',
};

interface ExtButton {
  label: string;
  href: string;
  primary?: boolean;
}

function extButtons(p: Project): ExtButton[] {
  const st = p.detail?.stats || {};
  const buttons: ExtButton[] = [];
  if (p.from === 'greasyfork') {
    buttons.push({ label: '在 GreasyFork 安装', href: p.url, primary: true });
    if (st.supportUrl) buttons.push({ label: '支持 / 反馈', href: st.supportUrl });
  } else if (p.showcase?.downloadUrl) {
    buttons.push({ label: '前往官网下载', href: p.showcase.downloadUrl, primary: true });
    buttons.push({ label: 'GitHub 仓库', href: p.url });
  } else {
    if (st.latestRelease?.url)
      buttons.push({
        label: `下载最新版 ${st.latestRelease.tag}`,
        href: st.latestRelease.url,
        primary: true,
      });
    buttons.push({
      label: 'GitHub 仓库',
      href: p.url,
      primary: !st.latestRelease?.url,
    });
    if (st.homepage) buttons.push({ label: '官网', href: st.homepage });
  }
  return buttons;
}

export default async function ProjectPage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  const p = getProject(slug);
  if (!p) notFound();
  const { showcase } = p;
  const d = p.detail || {};
  const features = showcase?.features ?? d.features ?? [];
  const install: ProjectDetail['install'] = showcase
    ? { title: '下载与安装', text: showcase.install }
    : d.install;
  // 简介与安装说明里混着 README 的 Markdown 残留，构建期统一渲染成干净 HTML。
  const summaryHtml = showcase ? '' : await renderMarkdown(d.summary);
  const installHtml = await renderMarkdown(install?.text);
  const st = d.stats || {};
  // 静态快照可能落后于实际发布，提供固定下载入口时不展示版本号。
  const release = showcase?.downloadUrl ? undefined : st.latestRelease;
  const media = mediaOf(p);

  const statItems: [string, string][] =
    p.from === 'greasyfork'
      ? [
          ['总安装量', fmtNum(st.totalInstalls)],
          ['评分', st.rating != null ? `${st.rating}% 好评` : '—'],
          ['版本', st.version || '—'],
          ['最近更新', st.pushedAt || '—'],
        ]
      : [
          ['Star', fmtNum(st.stars)],
          ['Fork', fmtNum(st.forks)],
          ['主要语言', st.language || '—'],
          ['许可证', st.license || '—'],
          ['最近更新', st.pushedAt || '—'],
          ['最新版本', release?.tag || '—'],
        ];
  const topics = [...(st.topics || []), ...(p.tags || [])];
  const pageUrl = `${SITE}/projects/${p.slug}/`;
  const ld: Record<string, unknown> = {
    '@context': 'https://schema.org',
    '@type': 'SoftwareApplication',
    name: p.name,
    description: p.description,
    url: pageUrl,
    applicationCategory: p.categoryLabel,
    operatingSystem: p.icons?.length ? p.icons.join(', ') : 'Web',
    ...(p.link ? { identifier: p.link } : {}),
    ...(st.author ? { author: { '@type': 'Person', name: st.author } } : {}),
    ...(st.license ? { license: st.license } : {}),
    ...(st.language ? { programmingLanguage: st.language } : {}),
    ...(typeof st.stars === 'number'
      ? { interactionStatistic: { '@type': 'InteractionCounter', interactionType: 'https://schema.org/LikeAction', userInteractionCount: st.stars } }
      : {}),
    ...(media[0] ? { image: media[0].startsWith('http') ? media[0] : SITE + media[0] } : {}),
    ...(p.url ? { sameAs: p.url } : {}),
  };
  const ldJson = JSON.stringify(ld).replace(/</g, '\\u003c');
  const buttons = extButtons(p);
  const related = relatedProjects(p);
  const links = (
    <div className="ext-links">
      {buttons.map((b) => (
        <Button
          key={b.href + b.label}
          label={b.label}
          href={b.href}
          target="_blank"
          rel="noopener"
          variant={b.primary ? 'primary' : 'secondary'}
          size="lg"
        />
      ))}
    </div>
  );

  const rows: [string, React.ReactNode][] = [
    ['分类', p.categoryLabel],
    ['来源', p.from === 'greasyfork' ? 'GreasyFork' : 'GitHub'],
    [
      '原项目',
      <a key="url" href={p.url} target="_blank" rel="noopener">
        {p.link}
      </a>,
    ],
    ['语言/平台', p.icons?.length ? <IconChips key="icons" icons={p.icons} /> : '—'],
    ...(st.license ? [['许可证', st.license] as [string, React.ReactNode]] : []),
    ...(st.createdAt ? [['项目创建', st.createdAt] as [string, React.ReactNode]] : []),
    ...(st.pushedAt
      ? [['最近更新', relDate(st.pushedAt)] as [string, React.ReactNode]]
      : []),
    ...(release
      ? [
          [
            '最新版本',
            `${release.tag}${release.publishedAt ? `（${release.publishedAt}）` : ''}`,
          ] as [string, React.ReactNode],
        ]
      : []),
    ...(st.author ? [['作者', st.author] as [string, React.ReactNode]] : []),
    ['项目状态', STATUS_LABEL[p.status] || p.status],
    ['在清单里', p.stale ? `已隐藏（超过 ${STALE_DAYS} 天没更新）` : '显示中'],
    ...(p.addedAt ? [['收录日期', p.addedAt] as [string, React.ReactNode]] : []),
    ...(d.fetchedAt ? [['数据更新', d.fetchedAt] as [string, React.ReactNode]] : []),
  ];

  // 头部的标签块会同时收到语言/平台图标、仓库 topics 和统计项，三处常有重复：
  // 比如 kotlin 既在图标里又在 topics 里，「主要语言 Kotlin」又重复一遍；
  // 按不区分大小写去重，只保留第一次出现的那枚标签。
  const chipSeen = new Set<string>();
  const addChip = (v?: string | null) => {
    const t = (v || '').trim().toLowerCase();
    if (!t || chipSeen.has(t)) return false;
    chipSeen.add(t);
    return true;
  };
  const iconChips = (p.icons || []).filter((icon) => addChip(icon));
  const topicChips = topics.filter((topic) => addChip(topic)).slice(0, 8);
  const statChips = statItems.filter(
    ([key, value]) =>
      value !== '—' &&
      !(showcase && rows.some(([label]) => label === key)) &&
      // 语言已经以图标或 topic 标签出现时，「主要语言 xx」不再重复一遍。
      (key !== '主要语言' || addChip(value)),
  );
  const facts = (
    <div className="know">
      {!showcase && <p className="lbl">基本情况</p>}
      <div>
        {!showcase && <IconChips icons={iconChips} />}
        {topicChips.map((topic) => (
          <span key={topic} className="chip">{topic}</span>
        ))}
        {statChips.map(([key, value]) => (
          <span key={key} className="chip">{key} {value}</span>
        ))}
      </div>
    </div>
  );

  return (
    <>
      <a className="skip" href="#main">
        跳到项目详情
      </a>
      <div className="topbar" role="banner">
        <a className="brand" href="/">
          Awesome <em>Bilibili</em> Extra
        </a>
        <a className="gh" href="/">
          ← 全部项目
        </a>
      </div>
      <script
        type="application/ld+json"
        // 构建期由项目数据生成的结构化数据
        dangerouslySetInnerHTML={{ __html: ldJson }}
      />
      <article className="article" id="main" role="main" tabIndex={-1}>
        <p className="crumb">
          <a href="/">全部项目</a> / {p.categoryLabel}
        </p>
        {showcase && p.assets?.icon && (
          <img
            className="project-icon"
            src={`/projects/${p.slug}/assets/${p.assets.icon}`}
            width="64"
            height="64"
            alt=""
          />
        )}
        <Heading level={1}>{p.name}</Heading>
        <p className="slug">{p.link}</p>
        {p.stale && (
          <div className="stale-banner" role="note">
            <strong>先藏起来了。</strong>这个项目已经 {p.staleDays}{' '}
            天没更新（最后一次是 {p.lastUpdate}），所以不在清单里显示。作者恢复更新后会自动回来。下面是藏起来之前抓到的数据。
          </div>
        )}
        <div className="say-box">
          <p className="lbl">干什么的</p>
          <p>{showcase?.intro ?? p.description}</p>
        </div>
        {summaryHtml && (
          <div
            className="lede-def md"
            // 构建期由 lib/markdown.mjs 解析并做标签白名单消毒，这里只注入结果。
            dangerouslySetInnerHTML={{ __html: summaryHtml }}
          />
        )}
        {buttons.length > 0 && (
          <div className="ext-links head-actions">
            {buttons.map((b) => (
              <Button
                key={`head-${b.href}${b.label}`}
                label={b.label}
                href={b.href}
                target="_blank"
                rel="noopener"
                variant={b.primary ? 'primary' : 'secondary'}
                size="lg"
              />
            ))}
          </div>
        )}
        {!showcase && facts}
        {showcase ? (
          media[0] && <Screenshot src={media[0]} caption={showcase.captions[0]} primary />
        ) : (
          <figure className="media-fig">
            <DetailGallery name={p.name} description={p.description} media={media} />
            {media.length > 0 && <figcaption>{p.name} 的截图</figcaption>}
          </figure>
        )}
        {features.length > 0 && (
          <div className="chap-block">
            <Heading level={2} className="chap">
              能做什么
            </Heading>
            <ul className={showcase ? 'showcase-features' : 'feat'}>
              {features.map((f, i) => (
                <li key={i}>{f}</li>
              ))}
            </ul>
          </div>
        )}
        {showcase && media.length > 1 && (
          <div className="showcase-shots">
            {media.slice(1).map((src, i) => (
              <Screenshot key={src} src={src} caption={showcase.captions[i + 1]} />
            ))}
          </div>
        )}
        {install && (
          <div className="chap-block">
            <Heading level={2} className="chap">
              {install.title || '怎么装'}
            </Heading>
            {installHtml && (
              <div
                className="install-text md"
                // 同上：lib/markdown.mjs 渲染并消毒后的 HTML。
                dangerouslySetInnerHTML={{ __html: installHtml }}
              />
            )}
            {install.code && <CopyCode code={install.code} />}
            {showcase ? links : (
              <p>
                细节看 <a href={p.url} target="_blank" rel="noopener">原项目的说明</a>。
              </p>
            )}
          </div>
        )}
        {p.from !== 'greasyfork' && p.link.includes('/') && (
          <ProjectReadme repo={p.link} url={p.url} />
        )}
        <Heading level={2} className="chap">
          项目信息
        </Heading>
        {showcase && facts}
        <table className="meta">
          <tbody>
            {rows.map(([k, v]) => (
              <tr key={k}>
                <th scope="row">{k}</th>
                <td>{v}</td>
              </tr>
            ))}
          </tbody>
        </table>
        {related.length > 0 && (
          <>
            <Heading level={2} className="chap">
              同分类的其他项目
            </Heading>
            <div className="next-list">
              {related.map((r, i) => (
                <a key={r.slug} href={`/projects/${r.slug}/`}>
                  <span className="no">{i + 1}</span>
                  <span className="nm">{r.name}</span>
                  <span className="ds">{r.description}</span>
                  <span className="arr" aria-hidden="true">
                    →
                  </span>
                </a>
              ))}
            </div>
          </>
        )}
        {!showcase && (
          <>
            <Heading level={2} className="chap">去原项目看看</Heading>
            {links}
          </>
        )}
      </article>
      {buttons.length > 0 && (
        <div className="mobile-cta" role="complementary" aria-label="快捷操作">
          {buttons.slice(0, 2).map((b, i) => (
            <Button
              key={b.href + b.label}
              label={b.label}
              href={b.href}
              target="_blank"
              rel="noopener"
              variant={i === 0 ? 'primary' : 'secondary'}
              size="lg"
            />
          ))}
        </div>
      )}
      <footer>
        <a href="/">← 回清单</a> · 这里的数据抓自原项目，定期刷新 · 使用前请看{' '}
        <a
          href="https://github.com/degen-era/awesome-bilibili-extra/blob/main/USAGE.md"
          target="_blank"
          rel="noopener"
        >
          负责任使用条款
        </a>
      </footer>
    </>
  );
}

function Screenshot({
  src,
  caption,
  primary = false,
}: {
  src: string;
  caption?: string;
  primary?: boolean;
}) {
  return (
    <figure className="showcase-shot">
      <a
        href={src}
        target="_blank"
        rel="noopener"
        aria-label={caption ? `查看原图 · ${caption}` : '查看原图'}
      >
        <img src={src} alt={caption || '截图'} loading={primary ? 'eager' : 'lazy'} />
      </a>
      {caption && <figcaption>{caption}</figcaption>}
    </figure>
  );
}
