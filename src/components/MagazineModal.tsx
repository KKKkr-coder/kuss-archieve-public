import { useEffect, useState } from 'react';
import { motion, useMotionValue, useSpring } from 'motion/react';
import type { PostItem, SectionItem, SiteSettings } from '../lib/types';
import MagazineCover from './MagazineCover';
import ArticleStackCard from './ArticleStackCard';

type Props = {
  section: SectionItem;
  posts: PostItem[];
  settings: SiteSettings;
  likedIds: Set<string>;
  onClose: () => void;
  onSelectPost: (post: PostItem) => void;
};

function formatShortDate(iso?: string) {
  if (!iso) return '—';
  return iso.slice(0, 7).replace('-', '.');
}

/**
 * 杂志展开视图：
 * - 参考 Record Shelf 的居中奶油边框双栏卡片 + 深棕色 3D 展台 + 深色模糊环境背景；
 * - 杂志通过 layoutId 从书架平滑飞至右侧展台，关闭时反向飞回；
 * - 右侧支持 3D 鼠标倾角观察 + 点击翻转至封底目录（对应 RS 唱片背面曲目表）；
 * - 左侧上半部分保留 RS 风格元信息，下半部分为独立纵向滚动的文章陈列区（桌面端 3 列，纤细可拖动滚动条）。
 */
export default function MagazineModal({
  section,
  posts,
  settings,
  likedIds,
  onClose,
  onSelectPost,
}: Props) {
  const [flipped, setFlipped] = useState(false);

  // 3D 鼠标倾角
  const rawRx = useMotionValue(0);
  const rawRy = useMotionValue(0);
  const tiltX = useSpring(rawRx, { stiffness: 180, damping: 22 });
  const tiltY = useSpring(rawRy, { stiffness: 180, damping: 22 });

  useEffect(() => {
    setFlipped(false);
  }, [section.id]);

  // ESC 关闭（未打开文章阅读器时由父级协调，此处兜底）
  const onStageMove = (e: React.PointerEvent<HTMLDivElement>) => {
    const rect = e.currentTarget.getBoundingClientRect();
    const nx = (e.clientX - rect.left) / rect.width - 0.5;
    const ny = (e.clientY - rect.top) / rect.height - 0.5;
    rawRy.set(nx * 14);
    rawRx.set(-ny * 10);
  };

  const onStageLeave = () => {
    rawRx.set(0);
    rawRy.set(0);
  };

  const latestDate = posts[0]?.date;

  return (
    <motion.div
      className="mag-modal-backdrop"
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      transition={{ duration: 0.28, ease: [0.22, 1, 0.36, 1] }}
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
      role="dialog"
      aria-modal="true"
      aria-label={section.title}
    >
      <motion.div
        className="mag-modal"
        initial={{ opacity: 0, scale: 0.96, y: 18 }}
        animate={{ opacity: 1, scale: 1, y: 0 }}
        exit={{ opacity: 0, scale: 0.96, y: 14 }}
        transition={{ duration: 0.34, ease: [0.22, 1, 0.36, 1] }}
      >
        {/* 左侧：奶油纸质信息与独立文章陈列区 */}
        <section className="mag-modal__left">
          <div className="mag-modal__header">
            <div className="mag-modal__topline">
              <button type="button" className="mag-modal__back" onClick={onClose}>
                <span aria-hidden>←</span> {settings.ui.magazineBackToShelfLabel}
              </button>
              <span className="mag-modal__vol">VOL. {String(section.vol).padStart(2, '0')}</span>
            </div>

            <h2 className="mag-modal__title">{section.title}</h2>
            <p className="mag-modal__subtitle">{section.subtitle}</p>
            <p className="mag-modal__desc">{section.description}</p>

            <dl className="mag-modal__stats">
              <div>
                <dt>{settings.ui.magazineArticlesLabel}</dt>
                <dd>{posts.length}</dd>
              </div>
              <div>
                <dt>{settings.ui.magazineSinceLabel}</dt>
                <dd>{section.since}</dd>
              </div>
              <div>
                <dt>{settings.ui.magazineUpdatedLabel}</dt>
                <dd>{formatShortDate(latestDate)}</dd>
              </div>
            </dl>
          </div>

          {/* 独立纵向滚动的文章陈列区（每行 3 篇，纤细可拖动滚动条） */}
          <div className="mag-modal__articles-wrap" data-scroll-zone="true">
            {posts.length === 0 ? (
              <p className="empty-state">{settings.ui.emptyPostsText}</p>
            ) : (
              <div className="mag-modal__grid">
                {posts.map((post) => (
                  <ArticleStackCard
                    key={post.id}
                    post={post}
                    section={section}
                    compact
                    liked={likedIds.has(post.id)}
                    onSelect={onSelectPost}
                  />
                ))}
              </div>
            )}
          </div>
        </section>

        {/* 右侧：深棕色 3D 杂志展台（沿用 RS 展开态右侧展台风格） */}
        <section
          className="mag-modal__right"
          onPointerMove={onStageMove}
          onPointerLeave={onStageLeave}
        >
          <div className="mag-modal__controls">
            <button
              type="button"
              className="stage-icon-btn"
              onClick={() => setFlipped((f) => !f)}
              title={flipped ? 'Show Front Cover' : 'Flip to Back Cover'}
              aria-label="Flip magazine cover"
            >
              ↻
            </button>
            <button
              type="button"
              className="stage-icon-btn"
              onClick={onClose}
              title="Close (ESC)"
              aria-label="Close magazine"
            >
              ×
            </button>
          </div>

          <div className="mag-stage-scene">
            <motion.div
              layoutId={`mag-cover-${section.id}`}
              className="mag-stage-card"
              style={{ rotateX: tiltX, rotateY: tiltY }}
              transition={{ type: 'spring', stiffness: 250, damping: 28 }}
              onClick={() => setFlipped((f) => !f)}
            >
              <motion.div
                className="mag-flipper"
                animate={{ rotateY: flipped ? 180 : 0 }}
                transition={{ type: 'spring', stiffness: 170, damping: 22 }}
              >
                {/* 正面：完整放大封面 */}
                <div className="mag-face mag-face--front">
                  <MagazineCover section={section} brandLabel={settings.coverBrandLabel} />
                </div>

                {/* 封底：印刷版栏目目录（类似 RS 唱片背面曲目表） */}
                <div
                  className="mag-face mag-face--back"
                  onClick={(e) => {
                    // 避免点击封底文章条目时触发翻转
                    if ((e.target as HTMLElement).closest('button')) e.stopPropagation();
                  }}
                >
                  <div className="backcover">
                    <div className="backcover__top">
                      <span>{settings.coverBrandLabel}</span>
                      <span>VOL. {String(section.vol).padStart(2, '0')}</span>
                    </div>
                    <h3 className="backcover__title">{section.title}</h3>
                    <div className="backcover__label">{settings.ui.magazineBackTocTitle}</div>
                    <ol className="backcover__toc">
                      {posts.slice(0, 8).map((p, idx) => (
                        <li key={p.id}>
                          <button type="button" onClick={() => onSelectPost(p)}>
                            <span className="backcover__num">{String(idx + 1).padStart(2, '0')}</span>
                            <span className="backcover__name">{p.title}</span>
                            <span className="backcover__date">{p.date.slice(5)}</span>
                          </button>
                        </li>
                      ))}
                    </ol>
                    <div className="backcover__foot">
                      <span>{section.subtitle}</span>
                      <span>{posts.length} ISSUES</span>
                    </div>
                  </div>
                </div>
              </motion.div>
            </motion.div>
          </div>

          <div className="mag-modal__stage-hint">{settings.ui.magazineFlipHint}</div>
        </section>
      </motion.div>
    </motion.div>
  );
}
