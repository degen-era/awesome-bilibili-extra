import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { Button } from '@astryxdesign/core/Button';
import { Heading } from '@astryxdesign/core/Heading';
import DetailGallery, { GalleryImages } from '../../../components/DetailGallery';
import IconChips from '../../../components/IconChips';
import ProjectReadme from '../../../components/ProjectReadme';
import {
  SITE,
  STALE_DAYS,
  fmtNum,
  getProject,
  mediaOf,
  projects,
  relatedProjects,
  relDate,
  type Project,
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
  const title = `${p.name} · Awesome Bilibili Extra`;
  return {
    title,
    description: p.description,
    alternates: { canonical: pageUrl },
    robots: p.stale ? { index: false } : undefined,
    openGraph: { title, description: p.description, url: pageUrl, images: [ogImage] },
    twitter: { title, description: p.description, images: [ogImage] },
  };
}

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
  const d = p.detail || {};
  const st = d.stats || {};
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
          ['最新版本', st.latestRelease?.tag || '—'],
        ];
  const hasStats = statItems.some(([, v]) => v !== '—');
  const topics = [...(st.topics || []), ...(p.tags || [])];
  const buttons = extButtons(p);
  const summaryParas = (d.summary || '').split(/\n{2,}/).filter(Boolean);
  const related = relatedProjects(p);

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
    ...(st.latestRelease
      ? [
          [
            '最新版本',
            `${st.latestRelease.tag}${st.latestRelease.publishedAt ? `（${st.latestRelease.publishedAt}）` : ''}`,
          ] as [string, React.ReactNode],
        ]
      : []),
    ...(st.author ? [['作者', st.author] as [string, React.ReactNode]] : []),
    ['状态', p.status],
    ['在清单里', p.stale ? `已隐藏（超过 ${STALE_DAYS} 天没更新）` : '显示中'],
    ...(p.addedAt ? [['收录日期', p.addedAt] as [string, React.ReactNode]] : []),
    ...(d.fetchedAt ? [['数据更新', d.fetchedAt] as [string, React.ReactNode]] : []),
  ];

  return (
    <>
      <a className="skip" href="#main">
        跳到项目详情
      </a>
      <div className="topbar">
        <a className="brand" href="/">
          Awesome <em>Bilibili</em> Extra
        </a>
        <a className="gh" href="/">
          ← 全部项目
        </a>
      </div>
      <article className="article" id="main">
        <p className="crumb">
          <a href="/">全部项目</a> / {p.categoryLabel}
        </p>
        <p className="eyebrow">{p.categoryLabel}</p>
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
          <p>{p.description}</p>
        </div>
        {summaryParas.length > 0 && (
          <div className="lede-def">
            {summaryParas.map((t, i) => (
              <p key={i}>{t}</p>
            ))}
          </div>
        )}
        <div className="know">
          <p className="lbl">基本情况</p>
          <div>
            <IconChips icons={p.icons} />
            {topics.slice(0, 8).map((t) => (
              <span key={t} className="chip">
                {t}
              </span>
            ))}
            {hasStats &&
              statItems
                .filter(([, v]) => v !== '—')
                .map(([k, v]) => (
                  <span key={k} className="chip">
                    {k} {v}
                  </span>
                ))}
          </div>
        </div>
        <figure className="media-fig">
          <DetailGallery name={p.name} description={p.description} media={media} />
          <figcaption>{p.name} 的截图</figcaption>
        </figure>
        {(d.features || []).length > 0 && (
          <div className="chap-block">
            <Heading level={2} className="chap">
              能做什么
            </Heading>
            <ul className="feat">
              {d.features!.map((f, i) => (
                <li key={i}>{f}</li>
              ))}
            </ul>
          </div>
        )}
        {d.install && (
          <div className="chap-block">
            <Heading level={2} className="chap">
              {d.install.title || '怎么装'}
            </Heading>
            {d.install.text && <p>{d.install.text}</p>}
            {d.install.code && <pre>{d.install.code}</pre>}
            <p>
              细节看
              <a href={p.url} target="_blank" rel="noopener">
                原项目的说明
              </a>
              。
            </p>
          </div>
        )}
        {media.length > 1 && (
          <div className="chap-block gallery">
            <Heading level={2} className="chap">
              截图
            </Heading>
            <GalleryImages name={p.name} media={media} />
          </div>
        )}
        {p.from !== 'greasyfork' && p.link.includes('/') && (
          <ProjectReadme repo={p.link} url={p.url} />
        )}
        <Heading level={2} className="chap">
          项目信息
        </Heading>
        <table className="meta">
          <tbody>
            {rows.map(([k, v]) => (
              <tr key={k}>
                <th>{k}</th>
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
        <Heading level={2} className="chap">
          去原项目看看
        </Heading>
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
      </article>
      {buttons[0] && (
        <div className="mobile-cta">
          <Button
            label={buttons[0].label}
            href={buttons[0].href}
            target="_blank"
            rel="noopener"
            variant="primary"
            size="lg"
          />
        </div>
      )}
      <footer>
        <a href="/">← 回清单</a> · 这里的数据抓自原项目，定期刷新 · 使用前请看{' '}
        <a href="https://github.com/degen-era/awesome-bilibili-extra/blob/main/USAGE.md">
          负责任使用条款
        </a>
      </footer>
    </>
  );
}
