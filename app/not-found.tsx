import type { Metadata } from 'next';
import { Button } from '@astryxdesign/core/Button';
import { Heading } from '@astryxdesign/core/Heading';
import { SITE } from '../lib/projects';

export const metadata: Metadata = {
  title: '没找到这个页面 · Awesome Bilibili Extra',
  description: '这个地址没有对应的项目，可能已经删掉或改名了。',
  openGraph: {
    type: 'website',
    siteName: 'Awesome Bilibili Extra',
    title: '没找到这个页面 · Awesome Bilibili Extra',
    description: '这个地址没有对应的项目，可能已经删掉或改名了。',
    url: `${SITE}/404.html`,
    images: [{ url: `${SITE}/og.png`, alt: 'Awesome Bilibili Extra：哔哩哔哩第三方工具清单' }],
  },
};

export default function NotFound() {
  return (
    <>
      <a className="skip" href="#main">
        跳到正文
      </a>
      <div className="topbar" role="banner">
        <a className="brand" href="/">
          Awesome <em>Bilibili</em> Extra
        </a>
        <a className="gh" href="/">
          ← 全部项目
        </a>
      </div>
      <main id="main" className="nf-main" tabIndex={-1}>
        <header>
        <p className="eyebrow">404</p>
        <Heading level={1}>没找到这个页面</Heading>
        <p className="lede">
          这个地址没有对应的项目，可能已经删掉、归档清掉，或者改名了。回清单搜一下试试。
        </p>
        <p style={{ marginTop: '1.4rem' }}>
          <Button label="回清单" href="/" variant="primary" size="lg" />
        </p>
        </header>
      </main>
      <footer>
        <a href="/">← 回清单</a> · 数据在{' '}
        <a href="https://github.com/degen-era/awesome-bilibili-extra" target="_blank" rel="noopener">
          GitHub 仓库
        </a>{' '}
        里 · 使用前请看{' '}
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
