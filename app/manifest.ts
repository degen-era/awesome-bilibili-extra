import type { MetadataRoute } from 'next';

export const dynamic = 'force-static';

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: 'Awesome Bilibili Extra',
    short_name: 'Bilibili Extra',
    description: '哔哩哔哩的浏览器扩展、油猴脚本和第三方客户端清单',
    start_url: '/',
    display: 'standalone',
    background_color: '#f1f1f1',
    theme_color: '#fb7299',
    lang: 'zh-CN',
    icons: [
      { src: '/icon-192.png', sizes: '192x192', type: 'image/png' },
      { src: '/icon-512.png', sizes: '512x512', type: 'image/png', purpose: 'any' },
    ],
  };
}
