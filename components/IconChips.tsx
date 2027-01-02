import { iconSvg } from '../lib/format';

export default function IconChips({ icons }: { icons?: string[] }) {
  return (
    <>
      {(icons || []).map((icon) => {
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
    </>
  );
}
