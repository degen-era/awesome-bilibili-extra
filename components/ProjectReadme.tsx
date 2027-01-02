'use client';

// 详情页「项目 README」：展开时才从源 GitHub 仓库拉取 README 站内查看。
// 直接走 raw.githubusercontent.com 拿原文（无限流），marked 渲染 + DOMPurify
// 消毒（动态 import，不拖首屏），不再先打 60 次/时的 GitHub 匿名 API。
// 渲染结果按仓库缓存在 localStorage，7 天内不重复拉取。这里只做相对图片/
// 链接重写与版式适配；都拉不到时降级为原文链接，不报错、不白屏。
import { useId, useRef, useState } from 'react';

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
  // README 常写 <a name="readme-top"></a> 或 <a id="xxx"></a> 当锚点，正文里的
  // 「回到顶部」「跳到某节」靠它定位。这类空 a 会被后面的空链接清理删掉，先把
  // 它的 name/id 挪到空 span 上保住跳转目标（链接重写时按 user-content- 前缀对齐）。
  root.querySelectorAll('a[name], a[id]').forEach((a) => {
    if ((a.textContent || '').trim() || a.querySelector('img, svg, picture, video')) return;
    const id = a.getAttribute('name') || a.getAttribute('id') || '';
    if (!id) return;
    const span = doc.createElement('span');
    span.id = `user-content-${id}`;
    a.replaceWith(span);
  });
  // 给标题生成 GitHub 风格的锚点 id，文内目录里的 #锚点 才能跳转。
  const slugify = (text: string) =>
    (text || '')
      .toLowerCase()
      .replace(/[\p{Extended_Pictographic}\uFE0E\uFE0F]/gu, '')
      .replace(/[^\p{L}\p{N}\p{M}\s_-]/gu, '')
      .trim()
      .replace(/\s+/g, '-')
      .replace(/^-+|-+$/g, '');
  const slugCount = new Map<string, number>();
  const slugIds = new Map<string, string>();
  root.querySelectorAll('h1, h2, h3, h4, h5, h6').forEach((h) => {
    const base = slugify(h.textContent || '');
    if (!base) return;
    // 上面挪过来的锚点 span 已经占了某个 id 时，标题顺延编号，避免重复 id。
    let n = slugCount.get(base) || 0;
    while (root.querySelector(`[id="user-content-${CSS.escape(n ? `${base}-${n}` : base)}"]`))
      n += 1;
    slugCount.set(base, n + 1);
    const id = `user-content-${n ? `${base}-${n}` : base}`;
    h.id = id;
    if (!n) slugIds.set(base, id);
  });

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
      // 标题 id 带 user-content- 前缀，锚点 href 没加（还可能被百分号编码），对齐它。
      let id = href.slice(1);
      try {
        id = decodeURIComponent(id);
      } catch {
        /* 保留原样 */
      }
      if (!id) return;
      const plain = id.startsWith('user-content-') ? id.slice('user-content-'.length) : id;
      const direct = root.querySelector(`[id="user-content-${CSS.escape(plain)}"]`);
      if (direct && !id.startsWith('user-content-')) a.setAttribute('href', `#user-content-${plain}`);
      else if (!direct) {
        const hit = slugIds.get(slugify(plain));
        if (hit) a.setAttribute('href', `#${hit}`);
      }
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
    // 原 README 里常见的无 alt 图片（徽章、头像、logo）补上空 alt，避免屏幕阅读器读出文件名。
    if (!img.hasAttribute('alt')) img.setAttribute('alt', '');
  });
  // 只包了一张图片、又没有文字的链接（如作者头像墙）需要可读名称。
  root.querySelectorAll('a[href]').forEach((a) => {
    if (a.getAttribute('aria-label') || (a.textContent || '').trim()) return;
    const img = a.querySelector('img');
    if (!img) return;
    const alt = (img.getAttribute('alt') || '').trim();
    if (alt) return;
    const href = a.getAttribute('href') || '';
    const ghUser = href.match(/^https?:\/\/github\.com\/([\w.-]+)\/?$/i);
    if (ghUser) a.setAttribute('aria-label', `@${ghUser[1]}`);
    else a.setAttribute('aria-label', '查看图片');
  });
  // 任务列表的勾选框是只读的，补上名称，屏幕阅读器才知道勾的是哪一项。
  root.querySelectorAll('input[type="checkbox"]').forEach((box) => {
    if (box.hasAttribute('aria-label') || box.hasAttribute('aria-labelledby')) return;
    const li = box.closest('li');
    const text = (li?.textContent || '').replace(/\s+/g, ' ').trim();
    box.setAttribute('aria-label', text || '任务项');
    box.setAttribute('disabled', '');
  });
  // 图片的 alt 如果和所在段落/列表项的文字重复，屏幕阅读器会念两遍；这种图改成装饰图。
  root.querySelectorAll('img').forEach((img) => {
    const alt = (img.getAttribute('alt') || '').replace(/\s+/g, ' ').trim().toLowerCase();
    if (!alt) return;
    const link = img.closest('a');
    if (link && !(link.textContent || '').trim()) return;
    const block = img.closest('li, p, td, th, figcaption, blockquote');
    if (!block) return;
    const copy = block.cloneNode(true) as HTMLElement;
    copy.querySelectorAll('img, svg, video').forEach((n) => n.remove());
    const text = (copy.textContent || '').replace(/\s+/g, ' ').trim().toLowerCase();
    if (text && text.includes(alt)) img.setAttribute('alt', '');
  });
  // 空表头没有可读文字，留作表头只会让屏幕阅读器念出空白列名；改成普通单元格。
  root.querySelectorAll('th').forEach((th) => {
    if ((th.textContent || '').trim()) return;
    const td = doc.createElement('td');
    td.innerHTML = th.innerHTML;
    th.replaceWith(td);
  });
  // 空链接（没有文字、图片、控件，也没写名称）既点不到也念不出，直接去掉。
  root.querySelectorAll('a').forEach((a) => {
    if (a.getAttribute('aria-label') || a.getAttribute('title')) return;
    if ((a.textContent || '').trim()) return;
    if (a.querySelector('img, svg, picture, video, input, button')) return;
    a.remove();
  });
  // 列表里直接夹着非 li 子元素（常见于没闭合的原始 HTML）不合规，包进 li。
  root.querySelectorAll('ol, ul').forEach((list) => {
    let wrap: Element | null = null;
    for (const child of Array.from(list.childNodes)) {
      const tag = child.nodeType === 1 ? (child as Element).tagName : '';
      if (tag === 'LI' || tag === 'SCRIPT' || tag === 'TEMPLATE') {
        wrap = null;
        continue;
      }
      if (child.nodeType === 3 && !(child.textContent || '').trim()) continue;
      if (!wrap) {
        wrap = doc.createElement('li');
        list.insertBefore(wrap, child);
      }
      wrap.appendChild(child);
    }
  });
  // README 里的内联文字颜色在深色模式或浅底上经常对比度不够，统一交给站点链接色。
  root.querySelectorAll('a[style]').forEach((a) => {
    const el = a as HTMLElement;
    if (el.style.color) el.style.removeProperty('color');
    if (!el.getAttribute('style')?.trim()) a.removeAttribute('style');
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

  // 列标题补上 scope="col"，屏幕阅读器逐格朗读时能报出所在列名。
  root.querySelectorAll('thead th').forEach((th) => {
    if (!th.getAttribute('scope')) th.setAttribute('scope', 'col');
  });
  // 表格包一层横向滚动容器，移动端不撑破版面。
  root.querySelectorAll('table').forEach((table) => {
    const wrap = doc.createElement('div');
    wrap.className = 'readme-table-wrap';
    table.replaceWith(wrap);
    wrap.appendChild(table);
  });
  // 横向可滚动的代码块和表格容器要能用键盘聚焦滚动。
  root.querySelectorAll('pre').forEach((pre) => pre.setAttribute('tabindex', '0'));
  root.querySelectorAll('.readme-table-wrap').forEach((wrap) => wrap.setAttribute('tabindex', '0'));

  // README 标题整体降两级（从 h3 起），并顺次修正跳级，避免与站点 h1/h2 冲突。
  let prev = 2;
  root.querySelectorAll('h1, h2, h3, h4, h5, h6').forEach((h) => {
    const orig = Number(h.tagName[1]);
    const level = Math.max(3, Math.min(orig + 2, prev + 1, 6));
    const next = doc.createElement(`h${level}`);
    next.innerHTML = h.innerHTML;
    if (h.className) next.className = h.className;
    if (h.id) next.id = h.id;
    h.replaceWith(next);
    prev = level;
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
const CACHE_PREFIX = 'readme:v10:';
const CACHE_TTL = 7 * 86400e3;

function readCache(repo: string): string | null {
  try {
    const raw = localStorage.getItem(CACHE_PREFIX + repo);
    if (!raw) return null;
    const hit = JSON.parse(raw) as { at: number; html: string };
    if (!hit || typeof hit.html !== 'string' || Date.now() - hit.at > CACHE_TTL) return null;
    return hit.html;
  } catch {
    return null;
  }
}
function writeCache(repo: string, html: string) {
  try {
    localStorage.setItem(CACHE_PREFIX + repo, JSON.stringify({ at: Date.now(), html }));
  } catch {
    /* 配额满或隐私模式写不进去，不影响显示 */
  }
}

async function fetchReadme(repo: string): Promise<string> {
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
    // GitHub 渲染的 README HTML 约定：包一层 article.markdown-body 供适配函数处理。
    const clean = DOMPurify.sanitize(await marked.parse(md), {
      ADD_ATTR: ['target'],
    });
    const adapted = adaptReadmeHtml(
      `<article class="markdown-body">${clean}</article>`,
      repo,
      path,
    );
    if (adapted.trim()) return adapted;
  }
  throw new Error('README not found');
}

export default function ProjectReadme({ repo, url }: { repo: string; url: string }) {
  const [open, setOpen] = useState(false);
  const [state, setState] = useState<State>('idle');
  const [html, setHtml] = useState('');
  const loadingRef = useRef(false);
  const panelId = useId();

  async function load() {
    if (loadingRef.current || state === 'done') return;
    const cached = readCache(repo);
    if (cached) {
      setHtml(cached);
      setState('done');
      return;
    }
    loadingRef.current = true;
    setState('loading');
    try {
      const adapted = await fetchReadme(repo);
      if (!adapted.trim()) throw new Error('empty README');
      setHtml(adapted);
      setState('done');
      writeCache(repo, adapted);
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
        aria-controls={panelId}
        onClick={toggle}
      >
        {open ? '收起 README' : '展开 README，在站内直接看'}
      </button>
      <div id={panelId}>
      {open && state === 'loading' && (
        <p className="readme-note" role="status">
          正在从 GitHub 拉取 README…
        </p>
      )}
      {open && state === 'error' && (
        <p className="readme-note" role="status">
          暂时拉不到这份 README（可能没有 README，或网络被挡住）。可以直接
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
            // 外链图片可能已经失效（如第三方徽章服务停摆），加载失败时隐藏它和只剩这张图的链接/段落，不留裂图。
            onErrorCapture={(e) => {
              const t = e.target;
              if (!(t instanceof HTMLImageElement)) return;
              t.hidden = true;
              const link = t.closest('a');
              if (link && !(link.textContent || '').trim() && link.querySelectorAll('img').length === 1) {
                link.hidden = true;
              }
              const block = (link && link.hidden ? link : t).closest('p');
              if (
                block &&
                !(block.textContent || '').trim() &&
                !block.querySelector('img:not([hidden]), video, svg, iframe')
              ) {
                block.hidden = true;
              }
            }}
          />
          <p className="readme-note">内容直接来自原仓库 README。</p>
        </>
      )}
      </div>
    </div>
  );
}
