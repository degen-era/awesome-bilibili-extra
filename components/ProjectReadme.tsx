'use client';

// 详情页「项目 README」：展开时才从源 GitHub 仓库拉取 README 站内查看。
// 首选 GitHub API 的 HTML 渲染（Accept: application/vnd.github.html），
// Markdown 渲染与 HTML 消毒由 GitHub 服务端完成；API 限流/失败时退回
// raw 原文 + marked 渲染 + DOMPurify 消毒（动态 import，不拖首屏）。
// 这里只做相对图片/链接重写与版式适配。都拉不到时降级为原文链接，
// 不报错、不白屏。
import { useRef, useState } from 'react';

type State = 'idle' | 'loading' | 'done' | 'error';

const STRIP_TAGS = 'script, iframe, form, object, embed, link, meta, style, base';

// 把 GitHub 渲染的 README HTML 改到能在本站正常显示：
// 相对图片 → raw 地址，相对链接 → blob 地址，锚点对齐 user-content- 前缀。
function adaptReadmeHtml(html: string, repo: string, knownPath?: string): string {
  const doc = new DOMParser().parseFromString(html, 'text/html');
  const root = doc.querySelector('article.markdown-body') || doc.body;

  root.querySelectorAll(STRIP_TAGS).forEach((el) => el.remove());
  // 标题旁的锚点图标链接在站内没意义，去掉。
  root.querySelectorAll('a.anchor').forEach((el) => el.remove());

  // README 可能不在仓库根目录（如 .github/README.md），GitHub 渲染结果
  // 的 data-path 给出了实际路径，相对链接按它解析。
  const readmePath =
    knownPath ||
    doc.querySelector('#readme')?.getAttribute('data-path') ||
    'README.md';
  const blobBase = `https://github.com/${repo}/blob/HEAD/${readmePath}`;
  const rawBase = `https://raw.githubusercontent.com/${repo}/HEAD/${readmePath}`;
  const isAbsolute = (v: string) =>
    /^(https?:)?\/\//i.test(v) || /^(mailto|tel|data):/i.test(v);

  root.querySelectorAll('a[href]').forEach((a) => {
    const href = a.getAttribute('href') || '';
    if (/^\s*javascript:/i.test(href)) {
      a.removeAttribute('href');
      return;
    }
    if (href.startsWith('#')) {
      // GitHub 给标题 id 加了 user-content- 前缀，锚点 href 没加，对齐它。
      const id = href.slice(1);
      if (id && !id.startsWith('user-content-') && root.querySelector(`[id="user-content-${CSS.escape(id)}"]`))
        a.setAttribute('href', `#user-content-${id}`);
      return;
    }
    if (!isAbsolute(href)) {
      try {
        a.setAttribute('href', new URL(href, blobBase).href);
      } catch {
        /* 解析不了的相对链接保持原样 */
      }
    }
    a.setAttribute('target', '_blank');
    a.setAttribute('rel', 'noopener noreferrer');
  });

  root.querySelectorAll('img').forEach((img) => {
    const src = img.getAttribute('src') || '';
    if (src && !isAbsolute(src)) {
      try {
        img.setAttribute('src', new URL(src, rawBase).href);
      } catch {
        /* 同上 */
      }
    }
    img.removeAttribute('srcset');
    img.setAttribute('loading', 'lazy');
    img.setAttribute('decoding', 'async');
  });
  root.querySelectorAll('source').forEach((s) => s.removeAttribute('srcset'));
  root.querySelectorAll('video[src]').forEach((v) => {
    const src = v.getAttribute('src') || '';
    if (src && !isAbsolute(src)) {
      try {
        v.setAttribute('src', new URL(src, rawBase).href);
      } catch {
        /* 同上 */
      }
    }
  });

  // 表格包一层横向滚动容器，移动端不撑破版面。
  root.querySelectorAll('table').forEach((table) => {
    const wrap = doc.createElement('div');
    wrap.className = 'readme-table-wrap';
    table.replaceWith(wrap);
    wrap.appendChild(table);
  });

  return root.innerHTML;
}

const RAW_CANDIDATES = [
  'README.md',
  'readme.md',
  'README.MD',
  'README.markdown',
  'README',
  '.github/README.md',
  'docs/README.md',
];

// 首选 GitHub 服务端渲染的 HTML；未认证 API 有 60 次/时/IP 限流，
// 共享出口 IP 容易撞上，失败时退回 raw 原文本地渲染+消毒。
async function fetchReadme(repo: string): Promise<string> {
  try {
    const res = await fetch(`https://api.github.com/repos/${repo}/readme`, {
      headers: { Accept: 'application/vnd.github.html' },
    });
    if (res.ok) return adaptReadmeHtml(await res.text(), repo);
  } catch {
    /* 落到 raw 兜底 */
  }
  for (const path of RAW_CANDIDATES) {
    let res: Response;
    try {
      res = await fetch(`https://raw.githubusercontent.com/${repo}/HEAD/${path}`);
    } catch {
      continue;
    }
    if (!res.ok) continue;
    const md = await res.text();
    if (!md.trim()) continue;
    const [{ marked }, { default: DOMPurify }] = await Promise.all([
      import('marked'),
      import('dompurify'),
    ]);
    const clean = DOMPurify.sanitize(await marked.parse(md));
    return adaptReadmeHtml(
      `<article class="markdown-body">${clean}</article>`,
      repo,
      path,
    );
  }
  throw new Error('README not found');
}

export default function ProjectReadme({ repo, url }: { repo: string; url: string }) {
  const [open, setOpen] = useState(false);
  const [state, setState] = useState<State>('idle');
  const [html, setHtml] = useState('');
  const loadingRef = useRef(false);

  async function load() {
    if (loadingRef.current || state === 'done') return;
    const cacheKey = `readme:${repo}`;
    try {
      const cached = sessionStorage.getItem(cacheKey);
      if (cached) {
        setHtml(cached);
        setState('done');
        return;
      }
    } catch {
      /* sessionStorage 不可用就直接拉 */
    }
    loadingRef.current = true;
    setState('loading');
    try {
      const adapted = await fetchReadme(repo);
      if (!adapted.trim()) throw new Error('empty README');
      setHtml(adapted);
      setState('done');
      try {
        sessionStorage.setItem(cacheKey, adapted);
      } catch {
        /* 缓存写不进去不影响显示 */
      }
    } catch {
      setState('error');
    } finally {
      loadingRef.current = false;
    }
  }

  function toggle() {
    const next = !open;
    setOpen(next);
    if (next) void load();
  }

  return (
    <div className="chap-block readme-block">
      <div className="readme-head">
        <h2 className="chap readme-title">项目 README</h2>
        <a href={url} target="_blank" rel="noopener noreferrer" className="readme-src">
          在 GitHub 查看原文
        </a>
      </div>
      <button
        type="button"
        className="readme-toggle"
        aria-expanded={open}
        onClick={toggle}
      >
        {open ? '收起 README' : '展开 README，在站内直接看'}
      </button>
      {open && state === 'loading' && (
        <p className="readme-note" role="status">
          正在从 GitHub 拉取 README…
        </p>
      )}
      {open && state === 'error' && (
        <p className="readme-note" role="status">
          暂时拉不到这份 README（可能没有 README，或 GitHub 接口限流）。可以直接
          <a href={url} target="_blank" rel="noopener noreferrer">
            去原仓库看
          </a>
          ，或
          <button type="button" className="readme-retry" onClick={() => void load()}>
            再试一次
          </button>
          。
        </p>
      )}
      {open && state === 'done' && (
        <>
          <div
            className="readme-body"
            // 内容由 GitHub 服务端渲染并消毒，这里只做链接重写后注入。
            dangerouslySetInnerHTML={{ __html: html }}
          />
          <p className="readme-note">内容直接来自原仓库 README。</p>
        </>
      )}
    </div>
  );
}
