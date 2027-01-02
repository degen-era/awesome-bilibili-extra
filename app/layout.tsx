import type { Metadata, Viewport } from 'next';
import '@astryxdesign/core/reset.css';
import '@astryxdesign/core/astryx.css';
import '@astryxdesign/theme-neutral/theme.css';
import './globals.css';
import { SITE } from '../lib/projects';

export const metadata: Metadata = {
  metadataBase: new URL(SITE),
  title: 'Awesome Bilibili Extra · 在线清单',
  manifest: '/manifest.webmanifest',
  appleWebApp: { title: 'Awesome Bilibili Extra', capable: true },
  openGraph: {
    type: 'website',
    siteName: 'Awesome Bilibili Extra',
    images: [{ url: '/og.png', alt: 'Awesome Bilibili Extra：哔哩哔哩第三方工具清单' }],
  },
  twitter: { card: 'summary_large_image', images: ['/og.png'] },
};

export const viewport: Viewport = {
  width: 'device-width',
  initialScale: 1,
  viewportFit: 'cover',
  themeColor: [
    { media: '(prefers-color-scheme: light)', color: '#f1f1f1' },
    { media: '(prefers-color-scheme: dark)', color: '#1b1b1b' },
  ],
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="zh-CN" data-astryx-theme="neutral">
      <body>{children}</body>
    </html>
  );
}
