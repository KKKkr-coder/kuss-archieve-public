import { memo, useState } from 'react';
import { motion } from 'motion/react';
import type { PostItem, SectionItem } from '../lib/types';

type Props = {
  post: PostItem;
  section?: SectionItem;
  showSectionTag?: boolean;
  compact?: boolean;
  liked?: boolean;
  onSelect: (post: PostItem) => void;
};

function formatDate(iso: string) {
  return iso.replace(/-/g, '.');
}

/**
 * 混合堆叠式报纸剪报文章卡片（Fanned Card Stack + Newspaper Clipping）：
 * 一组 3 层错位叠放的纸页共同代表「一篇文章」——
 * 最前方为完整剪报封面（可选封面图 + 报头栏目标签 + 标题 + 日期 + 导语），
 * 后方两张为带轻微偏移与旋转的真实文章内页预览，悬停时平滑扇形展开。
 */
function ArticleStackCard({
  post,
  section,
  showSectionTag = false,
  compact = false,
  liked = false,
  onSelect,
}: Props) {
  const [hovered, setHovered] = useState(false);
  const accent = section?.accent ?? 'var(--cobalt)';
  const paperTint = section?.paper ?? '#EFE6D6';
  const page1 = post.previewPages[0] || post.excerpt;
  const page2 = post.previewPages[1] || post.excerpt;
  const views = post.views ?? 0;
  const likes = post.likes ?? 0;

  return (
    <button
      type="button"
      className={`clip-stack ${compact ? 'is-compact' : ''}`}
      onMouseEnter={() => setHovered(true)}
      onMouseLeave={() => setHovered(false)}
      onFocus={() => setHovered(true)}
      onBlur={() => setHovered(false)}
      onClick={() => onSelect(post)}
      aria-label={`${post.title} (${formatDate(post.date)})`}
    >
      {/* 第 3 页（最底层内页预览） */}
      <motion.div
        className="clip-sheet clip-sheet--back2"
        aria-hidden
        initial={false}
        animate={
          hovered
            ? { x: 18, y: 2, rotate: 7.5 }
            : { x: 10, y: 3, rotate: 4 }
        }
        transition={{ type: 'spring', stiffness: 280, damping: 24 }}
      >
        <div className="clip-sheet__rule" />
        <p className="clip-sheet__snippet">{page2}</p>
        <div className="clip-sheet__lines">
          <i style={{ width: '92%' }} />
          <i style={{ width: '78%' }} />
          <i style={{ width: '86%' }} />
          <i style={{ width: '64%' }} />
        </div>
      </motion.div>

      {/* 第 2 页（中层内页预览） */}
      <motion.div
        className="clip-sheet clip-sheet--back1"
        aria-hidden
        initial={false}
        animate={
          hovered
            ? { x: 10, y: -2, rotate: 3.8 }
            : { x: 5, y: 1.5, rotate: 1.8 }
        }
        transition={{ type: 'spring', stiffness: 300, damping: 25 }}
      >
        <div className="clip-sheet__header">
          <span>P. 02</span>
          <span>{section?.title.toUpperCase() ?? 'ARCHIVE'}</span>
        </div>
        <p className="clip-sheet__snippet">{page1}</p>
        <div className="clip-sheet__lines">
          <i style={{ width: '96%' }} />
          <i style={{ width: '84%' }} />
          <i style={{ width: '90%' }} />
        </div>
      </motion.div>

      {/* 第 1 页（最前方报纸剪报封面：仅做整数像素垂直上浮，不做旋转/缩放，彻底避免文字模糊） */}
      <div className="clip-front">
        {post.coverImageUrl ? (
          <div className="clip-front__media">
            <img src={post.coverImageUrl} alt="" draggable={false} />
          </div>
        ) : (
          <div
            className="clip-front__masthead"
            style={{
              borderTopColor: paperTint === '#EFE6D6' || paperTint === '#E7DFCC' ? accent : paperTint,
            }}
          >
            <span className="clip-front__vol">
              {showSectionTag && section ? section.title.toUpperCase() : (post.kicker ?? 'NOTE')}
            </span>
            <span className="clip-front__dot" style={{ background: accent }} />
          </div>
        )}

        <div className="clip-front__body">
          <div className="clip-front__meta">
            <span className="clip-front__kicker">{post.kicker ?? section?.subtitle ?? '文章'}</span>
            <time className="clip-front__date">{formatDate(post.date)}</time>
          </div>
          <h3 className="clip-front__title">{post.title}</h3>
          <p className="clip-front__excerpt">{post.excerpt}</p>
          <div className="clip-front__stats" aria-label={`阅读 ${views}，点赞 ${likes}`}>
            <span className="clip-stat">
              <svg viewBox="0 0 16 16" fill="none" aria-hidden>
                <path
                  d="M1.5 8s2.4-4 6.5-4 6.5 4 6.5 4-2.4 4-6.5 4-6.5-4-6.5-4Z"
                  stroke="currentColor"
                  strokeWidth="1.3"
                />
                <circle cx="8" cy="8" r="1.8" stroke="currentColor" strokeWidth="1.3" />
              </svg>
              {views}
            </span>
            <span className={`clip-stat ${liked ? 'is-liked' : ''}`}>
              <svg viewBox="0 0 16 16" fill="none" aria-hidden>
                <path
                  d="M8 13.4s-5.2-3.2-5.2-6.8A3 3 0 0 1 8 4.4a3 3 0 0 1 5.2 2.2c0 3.6-5.2 6.8-5.2 6.8Z"
                  fill={liked ? 'currentColor' : 'none'}
                  stroke="currentColor"
                  strokeWidth="1.3"
                  strokeLinejoin="round"
                />
              </svg>
              {likes}
            </span>
          </div>
        </div>
      </div>
    </button>
  );
}

export default memo(ArticleStackCard);
