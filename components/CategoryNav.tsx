'use client';

// 分类导航：下拉级联（一级分组按钮 + 二级分类菜单），单行不换行不横滚；
// ≤860px 收成「分类」按钮 + 下拉面板（分组手风琴）。桌面悬停/点击展开，
// 键盘可达，scrollspy 高亮当前分类。
import { useEffect, useRef, useState } from 'react';

export interface NavItem {
  idx: number;
  label: string;
  sub: string;
  count: number;
}
export interface NavGroup {
  label: string;
  items: NavItem[];
}

export default function CategoryNav({ groups }: { groups: NavGroup[] }) {
  const [panelOpen, setPanelOpen] = useState(false);
  const [openGroup, setOpenGroup] = useState<number | null>(null);
  // 桌面端悬停展开后紧接着点击时，点击应保持展开而不是立刻收起。
  const hoverOpened = useRef<number | null>(null);
  // 用键盘打开分组后要聚焦第一项；等菜单真正展开（可见）后再聚焦。
  const pendingFocus = useRef<number | null>(null);
  const [active, setActive] = useState<number | null>(null);
  // 搜索过滤后各分类的当前命中数；null 表示未过滤，用构建期数量。
  const [live, setLive] = useState<Record<number, number> | null>(null);
  const wrapRef = useRef<HTMLDivElement>(null);
  const toggleRef = useRef<HTMLButtonElement>(null);
  const btnRefs = useRef<(HTMLButtonElement | null)[]>([]);
  const itemRefs = useRef<Map<string, HTMLAnchorElement>>(new Map());

  const isMobile = () =>
    typeof window !== 'undefined' && window.matchMedia('(max-width:860px)').matches;

  // 锚点偏移跟随粘性顶栏实际高度
  useEffect(() => {
    const topbar = document.querySelector('.topbar');
    if (!topbar) return;
    const toolbar = document.querySelector('.toolbar');
    const sync = () => {
      const h = `${(topbar as HTMLElement).offsetHeight}px`;
      document.documentElement.style.setProperty('--toolbar-h', h);
      document.documentElement.style.setProperty('--topbar-h', h);
      // 桌面端搜索工具栏也是吸顶的，锚点跳转要同时避开顶栏和工具栏。
      const stickyToolbar =
        toolbar && getComputedStyle(toolbar).position === 'sticky'
          ? (toolbar as HTMLElement).offsetHeight
          : 0;
      document.documentElement.style.setProperty(
        '--anchor-offset',
        `${(topbar as HTMLElement).offsetHeight + stickyToolbar}px`,
      );
    };
    sync();
    window.addEventListener('resize', sync);
    const ro = typeof ResizeObserver !== 'undefined' ? new ResizeObserver(sync) : null;
    if (ro) {
      ro.observe(topbar);
      if (toolbar) ro.observe(toolbar);
    }
    return () => {
      window.removeEventListener('resize', sync);
      ro?.disconnect();
    };
  }, []);

  // scrollspy
  useEffect(() => {
    const main = document.querySelector('main');
    if (!main) return;
    const total = groups.reduce((n, g) => n + g.items.reduce((m, i) => m + i.count, 0), 0);
    const spy = new IntersectionObserver(
      (entries) => {
        entries.forEach((en) => {
          if (en.isIntersecting)
            setActive(Number(en.target.id.replace('cat-', '')));
        });
      },
      { rootMargin: '-45% 0px -50% 0px' },
    );
    // 搜索过滤会让分类区块增删，重新挂观察；当前高亮对应区块被筛掉时清空。
    const sync = () => {
      const ids = new Set<number>();
      const counts: Record<number, number> = {};
      let cards = 0;
      main.querySelectorAll<HTMLElement>('section[id^="cat-"]').forEach((sec) => {
        spy.observe(sec);
        const idx = Number(sec.id.replace('cat-', ''));
        ids.add(idx);
        const n = sec.querySelectorAll('.card').length;
        counts[idx] = n;
        cards += n;
      });
      setActive((cur) => (cur != null && !ids.has(cur) ? null : cur));
      setLive(cards === total ? null : counts);
    };
    sync();
    const mo = new MutationObserver(sync);
    mo.observe(main, { childList: true, subtree: true });
    return () => {
      spy.disconnect();
      mo.disconnect();
    };
  }, [groups]);

  // 点击外部 / Esc 关闭；窗口变宽回桌面时收起移动面板
  useEffect(() => {
    const onClick = (e: MouseEvent) => {
      if (wrapRef.current && !wrapRef.current.contains(e.target as Node)) {
        setPanelOpen(false);
        setOpenGroup(null);
      }
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== 'Escape') return;
      hoverOpened.current = null;
      setPanelOpen(false);
      if (openGroup != null) btnRefs.current[openGroup]?.focus();
      else if (isMobile()) toggleRef.current?.focus();
      setOpenGroup(null);
    };
    const onResize = () => {
      if (!isMobile()) setPanelOpen(false);
    };
    document.addEventListener('click', onClick);
    document.addEventListener('keydown', onKey);
    window.addEventListener('resize', onResize);
    return () => {
      document.removeEventListener('click', onClick);
      document.removeEventListener('keydown', onKey);
      window.removeEventListener('resize', onResize);
    };
  }, [openGroup]);

  useEffect(() => {
    if (openGroup == null || pendingFocus.current !== openGroup) return;
    pendingFocus.current = null;
    const gi = openGroup;
    // 等菜单从 visibility:hidden 切到可见（样式生效）后再聚焦。
    let raf2 = 0;
    const raf = requestAnimationFrame(() => {
      raf2 = requestAnimationFrame(() => focusItem(gi, 0));
    });
    return () => {
      cancelAnimationFrame(raf);
      cancelAnimationFrame(raf2);
    };
  }, [openGroup]);

  // 移动端按钮宽度有限，只显示当前分类的短名（如「全站扩展」），分组名在下方标题里已有。
  const activeItem = active == null ? null : groups.flatMap((g) => g.items).find((i) => i.idx === active);
  const activeLabel = activeItem ? activeItem.sub : '';

  const countOf = (item: NavItem) => (live ? (live[item.idx] ?? 0) : item.count);
  const enabledItems = (gi: number) => groups[gi].items.filter((i) => countOf(i) > 0);
  const focusItem = (gi: number, ii: number) => {
    const items = enabledItems(gi);
    if (!items.length) return;
    const item = items[(ii + items.length) % items.length];
    itemRefs.current.get(`${gi}-${item.idx}`)?.focus();
  };

  return (
    <div className="nav-wrap" ref={wrapRef}>
      <button
        type="button"
        className="cat-toggle"
        ref={toggleRef}
        aria-haspopup="true"
        aria-expanded={panelOpen}
        aria-controls="catNav"
        // 窄屏上按钮只显示分类名（如「开发」），给读屏和语音控制补回「分类」上下文。
        aria-label={activeLabel ? `分类：${activeLabel}` : '分类'}
        onClick={() => {
          setPanelOpen((o) => !o);
          if (panelOpen) setOpenGroup(null);
        }}
      >
        <span className="tt">
          <span className="tt-k">分类</span>
          {activeLabel && <span className="cur">{activeLabel}</span>}
        </span>
        <span className="caret" aria-hidden="true">
          ▾
        </span>
      </button>
      <nav
        id="catNav"
        aria-label="项目分类"
        className={panelOpen ? 'open' : undefined}
      >
        {groups.map((g, gi) => {
          const open = openGroup === gi;
          const groupActive = g.items.some((i) => i.idx === active);
          const items = enabledItems(gi);
          const groupOff = items.length === 0;
          return (
            <div
              key={g.label}
              className={`cat-group${open ? ' open' : ''}`}
              onPointerEnter={(e) => {
                if (e.pointerType === 'mouse' && !isMobile()) {
                  hoverOpened.current = gi;
                  setOpenGroup(gi);
                }
              }}
              onPointerLeave={(e) => {
                if (
                  e.pointerType === 'mouse' &&
                  !isMobile() &&
                  !(e.currentTarget as HTMLElement).contains(document.activeElement)
                ) {
                  hoverOpened.current = null;
                  setOpenGroup(null);
                }
              }}
            >
              <button
                type="button"
                className={`cat-btn${groupActive ? ' active' : ''}${groupOff ? ' off' : ''}`}
                ref={(el) => {
                  btnRefs.current[gi] = el;
                }}
                aria-haspopup="true"
                aria-expanded={open}
                onClick={() => {
                  if (hoverOpened.current === gi) {
                    hoverOpened.current = null;
                    setOpenGroup(gi);
                    return;
                  }
                  setOpenGroup(open ? null : gi);
                }}
                onKeyDown={(e) => {
                  if (e.key === 'ArrowDown') {
                    e.preventDefault();
                    hoverOpened.current = null;
                    // 分组已经展开（Enter/点击/悬停打开）时，菜单可见，直接把焦点送进第一项。
                    if (openGroup === gi) {
                      pendingFocus.current = null;
                      focusItem(gi, 0);
                    } else {
                      pendingFocus.current = gi;
                      setOpenGroup(gi);
                    }
                  }
                  if (e.key === 'ArrowRight' || e.key === 'ArrowLeft') {
                    e.preventDefault();
                    const d = e.key === 'ArrowRight' ? 1 : -1;
                    btnRefs.current[(gi + d + groups.length) % groups.length]?.focus();
                  }
                }}
              >
                {g.label}
                <span className="caret" aria-hidden="true">
                  ▾
                </span>
              </button>
              <div className="cat-menu" role="menu" aria-label={g.label}>
                {g.items.map((item) => {
                  const n = countOf(item);
                  if (n === 0)
                    return (
                      <span key={item.idx} className="cat-off" aria-disabled="true">
                        {item.sub}
                        <small>0</small>
                      </span>
                    );
                  const ii = items.indexOf(item);
                  return (
                    <a
                      key={item.idx}
                      role="menuitem"
                      href={`#cat-${item.idx}`}
                      ref={(el) => {
                        if (el) itemRefs.current.set(`${gi}-${item.idx}`, el);
                      }}
                      className={active === item.idx ? 'active' : undefined}
                      aria-current={active === item.idx ? 'true' : undefined}
                      onClick={() => {
                        setActive(item.idx);
                        setOpenGroup(null);
                        setPanelOpen(false);
                      }}
                      onKeyDown={(e) => {
                        if (e.key === 'ArrowDown') {
                          e.preventDefault();
                          focusItem(gi, ii + 1);
                        }
                        if (e.key === 'ArrowUp') {
                          e.preventDefault();
                          focusItem(gi, ii - 1);
                        }
                        if (e.key === 'Home') {
                          e.preventDefault();
                          focusItem(gi, 0);
                        }
                        if (e.key === 'End') {
                          e.preventDefault();
                          focusItem(gi, items.length - 1);
                        }
                        if (e.key === 'Tab') setOpenGroup(null);
                      }}
                    >
                      {item.sub}
                      <small>{n}</small>
                    </a>
                  );
                })}
              </div>
            </div>
          );
        })}
      </nav>
    </div>
  );
}
