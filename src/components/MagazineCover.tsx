import type { SectionItem } from '../lib/types';

/** 封面插画：复古中世纪现代风格的几何图案（参考 RS 唱片封套的版画感） */
function Art({ s }: { s: SectionItem }) {
  const a = s.accent;
  const b = s.accent2 ?? s.ink;
  switch (s.art) {
    case 'mountain':
      return (
        <svg viewBox="0 0 100 100" preserveAspectRatio="xMidYMax slice">
          <circle cx="72" cy="26" r="9" fill={b} opacity="0.55" />
          <path d="M-5 100 L30 48 L42 60 L58 30 L105 100 Z" fill={b} opacity="0.45" />
          <path d="M-5 100 L22 66 L34 76 L52 52 L66 64 L76 56 L105 100 Z" fill={a} opacity="0.92" />
          <path d="M58 30 L50 43 L55 41 L58 46 L62 40 L66 43 Z" fill={a} />
          <path d="M0 86 Q25 80 50 86 T100 84 L100 100 L0 100 Z" fill={b} opacity="0.35" />
        </svg>
      );
    case 'orbit':
      return (
        <svg viewBox="0 0 100 100" preserveAspectRatio="xMidYMid slice">
          <rect x="0" y="0" width="54" height="100" fill={a} />
          <ellipse cx="50" cy="54" rx="22" ry="38" fill={s.paper} />
          <path d="M50 30 C66 38 66 70 50 78 C34 70 34 38 50 30 Z" fill={a} />
          <circle cx="50" cy="54" r="5" fill={b} />
        </svg>
      );
    case 'waves':
      return (
        <svg viewBox="0 0 100 100" preserveAspectRatio="xMidYMid slice" fill="none" stroke={a} strokeWidth="1.4">
          {Array.from({ length: 14 }).map((_, i) => (
            <path key={i} d={`M-5 ${10 + i * 7} q12.5 -6 25 0 t25 0 t25 0 t25 0 t25 0`} />
          ))}
        </svg>
      );
    case 'leaf':
      return (
        <svg viewBox="0 0 100 100" preserveAspectRatio="xMidYMid meet">
          <path d="M30 96 C42 70 52 48 74 18" stroke={a} strokeWidth="1.6" fill="none" />
          {[
            [40, 74, -40],
            [46, 62, 30],
            [52, 52, -35],
            [58, 42, 35],
            [64, 33, -30],
            [70, 24, 25],
            [74, 18, -10],
          ].map(([x, y, r], i) => (
            <ellipse
              key={i}
              cx={x}
              cy={y}
              rx="11"
              ry="4.6"
              fill={a}
              opacity={0.82 + (i % 2) * 0.15}
              transform={`rotate(${r} ${x} ${y}) translate(${r < 0 ? -9 : 9} 0)`}
            />
          ))}
          <circle cx="24" cy="30" r="6" fill={b} opacity="0.85" />
        </svg>
      );
    case 'arches':
      return (
        <svg viewBox="0 0 100 100" preserveAspectRatio="xMidYMax slice" fill="none" stroke={a} strokeWidth="5">
          {[40, 31, 22, 13].map((r) => (
            <path key={r} d={`M${50 - r} 102 V60 A${r} ${r} 0 0 1 ${50 + r} 60 V102`} />
          ))}
        </svg>
      );
    case 'sun':
      return (
        <svg viewBox="0 0 100 100" preserveAspectRatio="xMidYMax slice">
          <circle cx="50" cy="64" r="30" fill={a} />
          {[0, 1, 2, 3, 4].map((i) => (
            <rect key={i} x="0" y={66 + i * 7} width="100" height={2 + i * 0.6} fill={s.paper} />
          ))}
        </svg>
      );
    case 'grid':
      return (
        <svg viewBox="0 0 100 100" preserveAspectRatio="xMidYMid slice">
          {Array.from({ length: 81 }).map((_, i) => (
            <circle key={i} cx={6 + (i % 9) * 11} cy={6 + Math.floor(i / 9) * 11} r="2" fill={a} />
          ))}
        </svg>
      );
    case 'moon':
    default:
      return (
        <svg viewBox="0 0 100 100" preserveAspectRatio="xMidYMid meet">
          <circle cx="50" cy="52" r="34" fill={a} />
          <circle cx="40" cy="42" r="6" fill={b} opacity="0.25" />
          <circle cx="60" cy="62" r="9" fill={b} opacity="0.2" />
          <circle cx="62" cy="38" r="4" fill={b} opacity="0.25" />
        </svg>
      );
  }
}

/**
 * 杂志封面。尺寸由外层容器决定，内部全部使用 cqw 单位，
 * 书架上的小封面与展开后的大封面共用同一个组件。
 */
export default function MagazineCover({
  section,
  brandLabel,
}: {
  section: SectionItem;
  brandLabel: string;
}) {
  return (
    <div className="cover" style={{ background: section.paper, color: section.ink }}>
      {section.coverImageUrl ? (
        <img className="cover__img" src={section.coverImageUrl} alt="" draggable={false} />
      ) : (
        <div className="cover__art">
          <Art s={section} />
        </div>
      )}
      <div className="cover__masthead">
        <span className="cover__eyebrow">
          {brandLabel} · {section.subtitle}
        </span>
        <span className="cover__title">{section.title}</span>
        <span className="cover__vol">VOL. {String(section.vol).padStart(2, '0')}</span>
      </div>
      <div className="cover__spine" />
      <div className="cover__grain" />
    </div>
  );
}
