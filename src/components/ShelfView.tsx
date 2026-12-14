import { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react';
import { motion, useMotionValue, useSpring } from 'motion/react';
import type { PostItem, SectionItem, SiteSettings } from '../lib/types';
import MagazineCover from './MagazineCover';
import Monstera from './Monstera';

type Props = {
  settings: SiteSettings;
  sections: SectionItem[];
  postsBySection: Record<string, PostItem[]>;
  openSectionId: string | null;
  onOpenSection: (section: SectionItem) => void;
  onGoToIndex: () => void;
};

const SPRING = { stiffness: 170, damping: 30, mass: 0.9 };

/** 根据序号给出略有差异的间距，避免机械的等距排列 */
function gapFor(i: number) {
  const g = [14, 6, 22, 10, 4, 18, 12, 8];
  return g[i % g.length];
}

/** 杂志背后滑出的内页预览：显示该栏目最新文章的标题与报刊排版线条 */
function PagePreview({ section, latestPost }: { section: SectionItem; latestPost?: PostItem }) {
  return (
    <div className="page">
      <div className="page__kicker">{latestPost?.kicker ?? section.subtitle}</div>
      <div className="page__title">{latestPost?.title ?? section.title}</div>
      <div className="page__cols">
        {[0, 1].map((c) => (
          <div key={c} className="page__col">
            {Array.from({ length: 11 }).map((_, i) => (
              <i key={i} style={{ width: `${70 + ((i * 37 + c * 13) % 30)}%` }} />
            ))}
          </div>
        ))}
      </div>
    </div>
  );
}

export default function ShelfView({
  settings,
  sections,
  postsBySection,
  openSectionId,
  onOpenSection,
  onGoToIndex,
}: Props) {
  const viewportRef = useRef<HTMLDivElement>(null);
  const trackRef = useRef<HTMLDivElement>(null);
  const itemRefs = useRef<(HTMLButtonElement | null)[]>([]);

  const target = useMotionValue(0);
  const x = useSpring(target, SPRING);
  const [minX, setMinX] = useState(0);
  const [hovered, setHovered] = useState<string | null>(null);
  const suppressClick = useRef(false);

  const clamp = useCallback((v: number) => Math.max(minX, Math.min(0, v)), [minX]);

  const measure = useCallback(() => {
    const vp = viewportRef.current;
    const tr = trackRef.current;
    const last = itemRefs.current[sections.length - 1];
    if (!vp || !tr || !last) return;
    const contentRight = last.offsetLeft + last.offsetWidth * 1.45 + vp.clientWidth * 0.1;
    const overflow = contentRight - vp.clientWidth;
    const m = overflow > 0 ? -overflow : 0;
    setMinX(m);
    target.set(Math.max(m, Math.min(0, target.get())));
  }, [target, sections.length]);

  useLayoutEffect(() => {
    measure();
    const ro = new ResizeObserver(measure);
    if (viewportRef.current) ro.observe(viewportRef.current);
    if (trackRef.current) ro.observe(trackRef.current);
    return () => ro.disconnect();
  }, [measure]);

  // 横向滚轮或 Shift+滚轮 平移书架（纵向滚轮留给整页纵向切换 All → Index）
  useEffect(() => {
    const vp = viewportRef.current;
    if (!vp) return;
    const onWheel = (e: WheelEvent) => {
      if (minX === 0 || openSectionId) return;
      const isHorizontal = Math.abs(e.deltaX) > Math.abs(e.deltaY) || e.shiftKey;
      if (!isHorizontal) return;
      const d = Math.abs(e.deltaX) > 0 ? e.deltaX : e.deltaY;
      const next = clamp(target.get() - d);
      if (next !== target.get()) {
        e.preventDefault();
        e.stopPropagation();
      }
      target.set(next);
    };
    vp.addEventListener('wheel', onWheel, { passive: false });
    return () => vp.removeEventListener('wheel', onWheel);
  }, [clamp, minX, openSectionId, target]);

  // 指针拖拽（带惯性 & 橡皮筋阻尼）
  const drag = useRef<{
    startX: number;
    startT: number;
    lastX: number;
    lastTime: number;
    v: number;
    moved: boolean;
  } | null>(null);

  const onPointerDown = (e: React.PointerEvent) => {
    if (e.pointerType === 'mouse' && e.button !== 0) return;
    drag.current = {
      startX: e.clientX,
      startT: target.get(),
      lastX: e.clientX,
      lastTime: performance.now(),
      v: 0,
      moved: false,
    };
  };

  const onPointerMove = (e: React.PointerEvent) => {
    const d = drag.current;
    if (!d) return;
    const dx = e.clientX - d.startX;
    if (!d.moved && Math.abs(dx) > 6) {
      d.moved = true;
      (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
    }
    if (!d.moved) return;
    const now = performance.now();
    d.v = (e.clientX - d.lastX) / Math.max(1, now - d.lastTime);
    d.lastX = e.clientX;
    d.lastTime = now;
    const raw = d.startT + dx;
    const over = raw > 0 ? raw : raw < minX ? raw - minX : 0;
    const v = over ? raw - over * 0.65 : raw;
    target.jump(v);
    x.jump(v);
  };

  const onPointerUp = () => {
    const d = drag.current;
    drag.current = null;
    if (!d || !d.moved) return;
    target.set(clamp(target.get() + d.v * 260));
    suppressClick.current = true;
    setTimeout(() => {
      suppressClick.current = false;
    }, 0);
  };

  const bringIntoView = useCallback(
    (i: number) => {
      const el = itemRefs.current[i];
      const vp = viewportRef.current;
      if (!el || !vp) return;
      const center = el.offsetLeft + el.offsetWidth / 2;
      target.set(clamp(vp.clientWidth * 0.5 - center));
    },
    [clamp, target]
  );

  // 左右方向键平移书架
  useEffect(() => {
    if (openSectionId) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'ArrowRight') target.set(clamp(target.get() - 220));
      if (e.key === 'ArrowLeft') target.set(clamp(target.get() + 220));
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [clamp, openSectionId, target]);

  return (
    <div className="view view--shelf">
      <div
        className={`shelf ${minX < 0 ? 'is-scrollable' : ''}`}
        ref={viewportRef}
        onPointerDown={onPointerDown}
        onPointerMove={onPointerMove}
        onPointerUp={onPointerUp}
        onPointerCancel={onPointerUp}
      >
        <motion.div className="shelf__track" ref={trackRef} style={{ x }}>
          <div className="shelf__items">
            {sections.map((s, i) => {
              const isOpened = openSectionId === s.id;
              const lifted = hovered === s.id && !isOpened;
              const latestPost = postsBySection[s.id]?.[0];

              return (
                <motion.button
                  key={s.id}
                  type="button"
                  ref={(el) => {
                    itemRefs.current[i] = el;
                  }}
                  className="mag"
                  aria-label={`${s.title} — ${s.subtitle}`}
                  onHoverStart={() => setHovered(s.id)}
                  onHoverEnd={() => setHovered((h) => (h === s.id ? null : h))}
                  onFocus={() => {
                    setHovered(s.id);
                    bringIntoView(i);
                  }}
                  onBlur={() => setHovered((h) => (h === s.id ? null : h))}
                  onClick={() => {
                    if (suppressClick.current) return;
                    onOpenSection(s);
                  }}
                  style={{
                    marginLeft: i === 0 ? 0 : gapFor(i),
                    zIndex: lifted ? 10 : 1,
                  }}
                >
                  {/* 杂志背后内页：悬停时向右滑出 */}
                  <motion.div
                    className="mag__pages"
                    initial={false}
                    animate={
                      isOpened
                        ? { x: '4%', y: 0, rotate: 0, opacity: 0 }
                        : lifted
                          ? { x: '46%', y: -18, rotate: 2.5, opacity: 1 }
                          : { x: '4%', y: 0, rotate: 0, opacity: 1 }
                    }
                    transition={{ type: 'spring', stiffness: 260, damping: 26 }}
                  >
                    <PagePreview section={s} latestPost={latestPost} />
                  </motion.div>

                  {/* 杂志实体：未打开时在此渲染并绑定 layoutId，打开时平滑过渡到右侧展台 */}
                  {!isOpened ? (
                    <motion.div
                      layoutId={`mag-cover-${s.id}`}
                      className="mag__body"
                      initial={false}
                      animate={lifted ? { y: -18 } : { y: 0 }}
                      transition={{ type: 'spring', stiffness: 300, damping: 26 }}
                    >
                      <MagazineCover section={s} brandLabel={settings.coverBrandLabel} />
                    </motion.div>
                  ) : (
                    <div className="mag__slot-placeholder" aria-hidden />
                  )}

                  <motion.div
                    className="mag__shadow"
                    initial={false}
                    animate={
                      isOpened
                        ? { opacity: 0, scaleX: 0.8 }
                        : lifted
                          ? { opacity: 0.55, scaleX: 0.92 }
                          : { opacity: 1, scaleX: 1 }
                    }
                    transition={{ type: 'spring', stiffness: 300, damping: 24 }}
                  />
                </motion.button>
              );
            })}
          </div>
          <div className="shelf__board" aria-hidden>
            <div className="shelf__top" />
            <div className="shelf__front" />
          </div>
        </motion.div>
      </div>

      <header className="hero">
        <h1 className="hero__title">
          <span>{settings.heroTitle[0]}</span>
          <span className="hero__line2">
            {settings.heroTitle[1]}
            <span className="hero__tagline">
              {settings.heroTagline[0]}
              <br />
              {settings.heroTagline[1]}
            </span>
          </span>
        </h1>
      </header>

      <button
        type="button"
        className="scroll-cue"
        onClick={onGoToIndex}
        aria-label={settings.ui.scrollToIndexHint}
      >
        <span>{settings.ui.scrollToIndexHint}</span>
        <span className="scroll-cue__arrow" aria-hidden>↓</span>
      </button>

      {settings.theme.showDecorLeaf && (
        <Monstera imageUrl={settings.theme.decorLeafImageUrl || undefined} />
      )}
    </div>
  );
}
