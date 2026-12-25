'use client';

// 列表页搜索 + 分类分组卡片。数据只含在架项目的精简字段（构建期传入），
// 首屏由静态导出预渲染全部卡片，hydration 后搜索即时过滤。
import { useMemo, useState } from 'react';
import { Card } from '@astryxdesign/core/Card';
import { Badge } from '@astryxdesign/core/Badge';
import type { Category, ListItem } from '../lib/projects';
import { fmtNum, iconSvg } from '../lib/format';

function Thumb({ item }: { item: ListItem }) {
  const [failed, setFailed] = useState(false);
  if (!item.hero || failed)
    return <div className="thumb-ph">{item.name.slice(0, 1).toUpperCase()}</div>;
  return (
    // 外链截图域名各异，静态导出不走图片优化
    // eslint-disable-next-line @next/next/no-img-element
    <img
      className="thumb"
      src={item.hero}
      alt=""
      loading="lazy"
      decoding="async"
      onError={() => setFailed(true)}
    />
  );
}

function ProjectCard({ item }: { item: ListItem }) {
  return (
    <Card className="card" padding={0}>
      <a href={`/projects/${item.slug}/`}>
        <Thumb item={item} />
      </a>
      <div className="body">
        <p className="say">{item.description}</p>
        <h3>
          <a href={`/projects/${item.slug}/`}>{item.name}</a>
        </h3>
        <div className="meta">
          {item.icons.map((icon) => {
            const svg = iconSvg(icon);
            return (
              <span key={icon} className="chip">
                {svg && (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img src={`/svg/${svg}.svg`} alt={icon} width={14} height={14} />
                )}{' '}
                {icon}
              </span>
            );
          })}
          <Badge label={item.from} variant="pink" />
          {item.stars != null && (
            <span className="src">★ {fmtNum(item.stars)}</span>
          )}
        </div>
      </div>
    </Card>
  );
}

export default function ProjectList({
  cats,
  items,
}: {
  cats: Category[];
  items: ListItem[];
}) {
  const [query, setQuery] = useState('');
  const q = query.trim().toLowerCase();
  const sections = useMemo(
    () =>
      cats.map((c, idx) => ({
        cat: c,
        idx,
        entries: items.filter(
          (p) =>
            p.category === c.id &&
            (!q ||
              `${p.name} ${p.description} ${p.link} ${p.tags.join(' ')}`
                .toLowerCase()
                .includes(q)),
        ),
      })),
    [cats, items, q],
  );
  const anyVisible = sections.some((s) => s.entries.length);

  return (
    <>
      <div className="toolbar">
        <input
          id="search"
          type="search"
          placeholder="搜一下：下载、去广告、直播…"
          aria-label="搜索项目"
          enterKeyHint="search"
          autoComplete="off"
          autoCapitalize="none"
          spellCheck={false}
          value={query}
          onChange={(e) => setQuery(e.target.value)}
        />
      </div>
      <main id="main">
        {sections.map(
          ({ cat, idx, entries }) =>
            entries.length > 0 && (
              <section key={cat.id} id={`cat-${idx}`} data-title={cat.label}>
                <h2>
                  {cat.label} <small>{entries.length} 个</small>
                </h2>
                <div className="grid">
                  {entries.map((p) => (
                    <ProjectCard key={p.slug} item={p} />
                  ))}
                </div>
              </section>
            ),
        )}
        {!anyVisible && <p>没搜到。换个词试试，或者清掉搜索翻分类。</p>}
      </main>
    </>
  );
}
