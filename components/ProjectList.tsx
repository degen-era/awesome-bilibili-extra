'use client';

// 列表页搜索 + 分类分组卡片。数据只含在架项目的精简字段（构建期传入），
// 首屏由静态导出预渲染全部卡片，hydration 后搜索即时过滤、分类内可切换排序。
import { useEffect, useMemo, useRef, useState } from 'react';
import { Card } from '@astryxdesign/core/Card';
import { Badge } from '@astryxdesign/core/Badge';
import type { Category, ListItem } from '../lib/projects';
import { fmtNum, iconSvg, isLogoLike } from '../lib/format';

type SortKey = 'default' | 'stars' | 'updated' | 'name';

const SORTS: [SortKey, string][] = [
  ['default', '默认'],
  ['stars', 'Star 最多'],
  ['updated', '最近更新'],
  ['name', '名称'],
];

// 搜索框下的快捷词：点一下等于把词填进搜索框，再点一次取消。
const KEYWORDS = ['下载', '直播', '客户端', 'AI', '弹幕', '广告'];

function searchText(item: ListItem) {
  return [
    item.name,
    item.description,
    item.link,
    item.categoryLabel,
    item.lang,
    item.author,
    ...(item.icons || []),
  ]
    .filter(Boolean)
    .join(' ')
    .toLowerCase();
}

function sortEntries(entries: ListItem[], sort: SortKey) {
  if (sort === 'default') return entries;
  const list = [...entries];
  if (sort === 'name') return list.sort((a, b) => a.name.localeCompare(b.name, 'zh-Hans-CN'));
  if (sort === 'stars')
    return list.sort(
      (a, b) => (b.stars ?? -1) - (a.stars ?? -1) || a.name.localeCompare(b.name, 'zh-Hans-CN'),
    );
  return list.sort(
    (a, b) =>
      (b.updated || '').localeCompare(a.updated || '') || a.name.localeCompare(b.name, 'zh-Hans-CN'),
  );
}

function Thumb({ item, onFail }: { item: ListItem; onFail: () => void }) {
  return (
    // 外链截图域名各异，静态导出不走图片优化
    // eslint-disable-next-line @next/next/no-img-element
    <img
      className={`thumb${isLogoLike(item.hero) ? ' contain' : ''}`}
      src={item.hero || ''}
      alt=""
      loading="lazy"
      decoding="async"
      onError={onFail}
    />
  );
}

function ProjectCard({ item }: { item: ListItem }) {
  const [failed, setFailed] = useState(false);
  const hasHero = !!item.hero && !failed;
  const href = `/projects/${item.slug}/`;
  return (
    <Card className={`card${hasHero ? '' : ' no-hero'}`} padding={0}>
      {hasHero ? (
        <a href={href} tabIndex={-1} aria-hidden="true">
          <Thumb item={item} onFail={() => setFailed(true)} />
        </a>
      ) : (
        <span className="card-av" aria-hidden="true">
          {item.name.slice(0, 1).toUpperCase()}
        </span>
      )}
      <div className="body">
        <p className="say">{item.description}</p>
        <h3>
          <a href={href}>{item.name}</a>
        </h3>
        <div className="meta">
          {item.icons.map((icon) => {
            const svg = iconSvg(icon);
            return (
              <span key={icon} className="chip">
                {svg && (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img src={`/svg/${svg}.svg`} alt={icon} width={14} height={14} loading="lazy" decoding="async" />
                )}{' '}
                {icon}
              </span>
            );
          })}
          <Badge label={item.from} variant="pink" />
          {item.stars != null && <span className="src">★ {fmtNum(item.stars)}</span>}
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
  const [sort, setSort] = useState<SortKey>('default');
  const restored = useRef(false);
  const searchRef = useRef<HTMLInputElement>(null);
  // 按 / 直接聚焦搜索框；正在输入或按住修饰键时不拦截。
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== '/' || e.ctrlKey || e.metaKey || e.altKey) return;
      const t = e.target as HTMLElement | null;
      if (
        t &&
        (t.tagName === 'INPUT' || t.tagName === 'TEXTAREA' || t.tagName === 'SELECT' || t.isContentEditable)
      )
        return;
      e.preventDefault();
      searchRef.current?.focus();
    };
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, []);
  // 首屏从 ?q= 与 ?sort= 恢复筛选，刷新、分享链接、后退都能回到同一结果。
  useEffect(() => {
    const sp = new URLSearchParams(window.location.search);
    const q0 = sp.get('q');
    const s0 = sp.get('sort');
    if (q0) setQuery(q0);
    if (s0 && SORTS.some(([k]) => k === s0)) setSort(s0 as SortKey);
    restored.current = true;
  }, []);
  useEffect(() => {
    if (!restored.current) return;
    const sp = new URLSearchParams(window.location.search);
    const cur = query.trim();
    if (cur) sp.set('q', cur);
    else sp.delete('q');
    if (sort !== 'default') sp.set('sort', sort);
    else sp.delete('sort');
    const qs = sp.toString();
    const next = window.location.pathname + (qs ? `?${qs}` : '') + window.location.hash;
    if (next !== window.location.pathname + window.location.search + window.location.hash)
      window.history.replaceState(null, '', next);
  }, [query, sort]);
  const q = query.trim().toLowerCase();

  const indexed = useMemo(
    () => items.map((item) => ({ item, text: searchText(item) })),
    [items],
  );

  const sections = useMemo(
    () =>
      cats.map((c, idx) => {
        const entries = indexed
          .filter(({ item, text }) => item.category === c.id && (!q || text.includes(q)))
          .map(({ item }) => item);
        return { cat: c, idx, entries: sortEntries(entries, sort) };
      }),
    [cats, indexed, q, sort],
  );
  const shown = sections.reduce((n, s) => n + s.entries.length, 0);
  const anyVisible = shown > 0;

  return (
    <>
      <div className="toolbar">
        <div className="search-row">
          <input
            id="search"
            ref={searchRef}
            type="search"
            placeholder="搜项目名、用途、语言或作者，如：下载、直播、Rust…"
            aria-label="搜索项目"
            enterKeyHint="search"
            autoComplete="off"
            autoCapitalize="none"
            spellCheck={false}
            value={query}
            onChange={(e) => setQuery(e.target.value)}
          />
        </div>
        <div className="filter-row">
          <div className="keywords" aria-label="快捷搜索">
            {KEYWORDS.map((k) => (
              <button
                key={k}
                type="button"
                className={`kw${query === k ? ' on' : ''}`}
                aria-pressed={query === k}
                onClick={() => setQuery((cur) => (cur === k ? '' : k))}
              >
                {k}
              </button>
            ))}
          </div>
          <div className="sort" role="group" aria-label="排序方式">
            {SORTS.map(([key, label]) => (
              <button
                key={key}
                type="button"
                className={`sort-btn${sort === key ? ' on' : ''}`}
                aria-pressed={sort === key}
                onClick={() => setSort(key)}
              >
                {label}
              </button>
            ))}
          </div>
        </div>
        <p className="sr-only" role="status" aria-live="polite">
          {q ? `找到 ${shown} 个和「${query.trim()}」相关的项目` : ''}
        </p>
        {q && (
          <p className="search-stat">
            找到 {shown} 个和「{query.trim()}」相关的项目
            <button type="button" className="clear-q" onClick={() => setQuery('')}>
              清空
            </button>
          </p>
        )}
      </div>
      <main id="main">
        {sections.map(
          ({ cat, idx, entries }) =>
            entries.length > 0 && (
              <section key={cat.id} id={`cat-${idx}`}>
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
        {!anyVisible && (
          <p className="empty-hint">没搜到「{query.trim()}」。换个词试试，或者点「清空」翻分类。</p>
        )}
      </main>
    </>
  );
}
