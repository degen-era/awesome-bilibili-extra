import type { MetadataRoute } from 'next';
import { SITE, visible } from '../lib/projects';

export const dynamic = 'force-static';

// 只收在架项目（下架页 noindex，不进 sitemap）。
export default function sitemap(): MetadataRoute.Sitemap {
  const dates = visible
    .map((p) => p.lastUpdate || p.detail?.fetchedAt || p.addedAt)
    .filter((d): d is string => !!d && !Number.isNaN(Date.parse(d)))
    .sort();
  const latest = dates[dates.length - 1];
  return [
    { url: `${SITE}/`, ...(latest ? { lastModified: latest } : {}) },
    ...visible.map((p) => {
      const last = p.lastUpdate || p.detail?.fetchedAt || p.addedAt;
      return { url: `${SITE}/projects/${p.slug}/`, ...(last ? { lastModified: last } : {}) };
    }),
  ];
}
