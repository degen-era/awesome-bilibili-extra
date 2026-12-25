import type { MetadataRoute } from 'next';
import { SITE, visible } from '../lib/projects';

export const dynamic = 'force-static';

// 只收在架项目（下架页 noindex，不进 sitemap）。
export default function sitemap(): MetadataRoute.Sitemap {
  return [
    { url: `${SITE}/` },
    ...visible.map((p) => ({ url: `${SITE}/projects/${p.slug}/` })),
  ];
}
