'use client';

// 详情页预览图 + 缩略图切换；无图时占位头图。图片加载失败自动隐藏，
// 不留裂图（外链截图可能失效）。
import { useState } from 'react';
import { isLogoLike } from '../lib/format';

export default function DetailGallery({
  name,
  description,
  media,
}: {
  name: string;
  description: string;
  media: string[];
}) {
  const [current, setCurrent] = useState(0);
  const [dead, setDead] = useState<Set<number>>(new Set());
  const alive = media.map((m, i) => ({ m, i })).filter(({ i }) => !dead.has(i));
  const shown = alive.find(({ i }) => i === current) || alive[0];

  // 没有可用图片时只留一块紧凑的占位，不再重复展示简介。
  if (!shown)
    return (
      <div className="ph ph-compact">
        <span className="big" aria-hidden="true">
          {name.slice(0, 1).toUpperCase()}
        </span>
        <span className="ph-note">这个项目没有提供截图，点上面的按钮去原项目看吧。</span>
      </div>
    );

  return (
    <>
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img
        className={`main-img${isLogoLike(shown.m) ? ' contain' : ''}`}
        src={shown.m}
        alt={`${name} 预览图`}
        fetchPriority="high"
        decoding="async"
        onError={() => setDead((d) => new Set(d).add(shown.i))}
      />
      {alive.length > 1 && (
        <div className="thumbs" role="group" aria-label="切换截图">
          {alive.map(({ m, i }) => (
            <button
              key={i}
              type="button"
              className={i === shown.i ? 'on' : undefined}
              aria-label={`查看第 ${i + 1} 张截图`}
              aria-pressed={i === shown.i}
              onClick={() => setCurrent(i)}
            >
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={m}
                alt=""
                loading="lazy"
                decoding="async"
                onError={() => setDead((d) => new Set(d).add(i))}
              />
            </button>
          ))}
        </div>
      )}
    </>
  );
}

// 详情页「截图」区：失效的外链图自动移除，不留裂图。
export function GalleryImages({ name, media }: { name: string; media: string[] }) {
  const [dead, setDead] = useState<Set<number>>(new Set());
  return (
    <>
      {media.map(
        (m, i) =>
          !dead.has(i) && (
            // eslint-disable-next-line @next/next/no-img-element
            <img
              key={i}
              src={m}
              alt={`${name} 预览图`}
              loading="lazy"
              decoding="async"
              onError={() => setDead((d) => new Set(d).add(i))}
            />
          ),
      )}
    </>
  );
}
