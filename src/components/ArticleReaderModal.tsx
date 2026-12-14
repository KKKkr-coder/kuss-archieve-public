import { useEffect, useMemo, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import '../styles/paper.css';
import type { PostItem, SectionItem, SiteSettings } from '../lib/types';
import { extractDocumentMeta, renderMarkdown } from '../lib/markdown';

type Props = {
  post: PostItem;
  section?: SectionItem;
  settings: SiteSettings;
  liked: boolean;
  prevPost?: PostItem | null;
  nextPost?: PostItem | null;
  onToggleLike: () => void;
  onNavigatePost: (post: PostItem) => void;
  onSelectTag: (tag: string) => void;
  onClose: () => void;
};

const READER_FONT_KEY = 'kuss_archive_reader_font_v1';
type ReaderFontSize = 'sm' | 'md' | 'lg';

function readReaderFontSize(): ReaderFontSize {
  try {
    const raw = window.localStorage.getItem(READER_FONT_KEY);
    if (raw === 'sm' || raw === 'md' || raw === 'lg') return raw;
  } catch {
    // 忽略本地存储受限环境
  }
  return 'md';
}

/** 完整论文级阅读视图：目录大纲、字数/阅读时长、字号切换、图片灯箱、分享直链、标签跳转、点赞与上下篇切换 */
export default function ArticleReaderModal({
  post,
  section,
  settings,
  liked,
  prevPost,
  nextPost,
  onToggleLike,
  onNavigatePost,
  onSelectTag,
  onClose,
}: Props) {
  const scrollRef = useRef<HTMLDivElement>(null);
  const [activeHeadingId, setActiveHeadingId] = useState<string>('');
  const [copiedLink, setCopiedLink] = useState(false);
  const [lightbox, setLightbox] = useState<{ src: string; caption?: string } | null>(null);
  const [tocOpenMobile, setTocOpenMobile] = useState(false);
  const [fontSize, setFontSize] = useState<ReaderFontSize>(() => readReaderFontSize());

  const handleFontSize = (next: ReaderFontSize) => {
    setFontSize(next);
    try {
      window.localStorage.setItem(READER_FONT_KEY, next);
    } catch {
      // 忽略本地存储受限环境
    }
  };

  const idPrefix = `post-${post.id}-`;
  const meta = useMemo(() => extractDocumentMeta(post.bodyMarkdown, idPrefix), [post.bodyMarkdown, idPrefix]);
  const hasToc = meta.headings.length >= 2;

  useEffect(() => {
    const trigger = document.activeElement;
    scrollRef.current?.focus({ preventScroll: true });
    return () => {
      if (trigger instanceof HTMLElement && trigger.isConnected) trigger.focus({ preventScroll: true });
    };
  }, []);

  // 切换上下篇时滚动回顶部
  useEffect(() => {
    scrollRef.current?.scrollTo({ top: 0 });
    setActiveHeadingId(meta.headings[0]?.id ?? '');
    setTocOpenMobile(false);
  }, [post.id, meta.headings]);

  const progressRef = useRef<HTMLSpanElement>(null);
  useEffect(() => {
    const container = scrollRef.current;
    if (!container) return;
    const headings = hasToc ? meta.headings.map(h => document.getElementById(h.id)) : [];
    const update = () => {
      const range = container.scrollHeight - container.clientHeight;
      const fraction = range > 0 ? Math.min(1, Math.max(0, container.scrollTop / range)) : 0;
      if (progressRef.current) progressRef.current.style.transform = `scaleX(${fraction})`;
      if (!headings.length) return;
      const limit = container.getBoundingClientRect().top + 96;
      let current = headings[0];
      for (const heading of headings) {
        if (!heading) continue;
        if (heading.getBoundingClientRect().top > limit && fraction < 0.999) break;
        current = heading;
      }
      setActiveHeadingId(current?.id ?? '');
    };
    const observer = new ResizeObserver(update);
    observer.observe(container);
    if (container.firstElementChild) observer.observe(container.firstElementChild);
    container.addEventListener('scroll', update, { passive: true });
    return () => {
      observer.disconnect();
      container.removeEventListener('scroll', update);
    };
  }, [hasToc, meta.headings]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.isComposing || e.altKey || e.ctrlKey || e.metaKey || e.shiftKey) return;
      if (lightbox || tocOpenMobile) {
        if (e.key === 'Escape') {
          e.stopPropagation();
          if (lightbox) setLightbox(null);
          else setTocOpenMobile(false);
        }
        return;
      }
      if (e.key !== 'ArrowLeft' && e.key !== 'ArrowRight') return;
      if ((e.target as HTMLElement)?.closest('input, textarea, select, video, audio, [contenteditable]') ||
          window.getSelection()?.toString()) return;
      e.stopPropagation();
      e.preventDefault();
      const target = e.key === 'ArrowLeft' ? prevPost : nextPost;
      if (target && !e.repeat) onNavigatePost(target);
    };
    window.addEventListener('keydown', onKey, true);
    return () => window.removeEventListener('keydown', onKey, true);
  }, [lightbox, tocOpenMobile, prevPost, nextPost, onNavigatePost]);

  const renderedBody = useMemo(
    () =>
      renderMarkdown(post.bodyMarkdown, {
        idPrefix,
        onZoomImage: (src, caption) => setLightbox({ src, caption }),
      }),
    [post.bodyMarkdown, idPrefix]
  );

  const handleCopyShareLink = async () => {
    const shareUrl = `${window.location.origin}/post/${encodeURIComponent(post.slug)}`;
    try {
      await navigator.clipboard.writeText(shareUrl);
      setCopiedLink(true);
      window.setTimeout(() => setCopiedLink(false), 1800);
    } catch {
      // 忽略剪贴板限制
    }
  };

  const scrollToHeading = (id: string) => {
    setActiveHeadingId(id);
    setTocOpenMobile(false);
    document.getElementById(id)?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  };

  const views = post.views ?? 0;
  const likes = post.likes ?? 0;
  const tags = post.tags ?? [];

  return (
    <motion.div
      className="reader-backdrop"
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      transition={{ duration: 0.24 }}
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
      role="dialog"
      aria-modal="true"
      aria-label={post.title}
    >
      <motion.article
        className={`reader-sheet ${hasToc ? 'has-toc' : ''}`}
        initial={{ opacity: 0, y: 24, scale: 0.98 }}
        animate={{ opacity: 1, y: 0, scale: 1 }}
        exit={{ opacity: 0, y: 16, scale: 0.98 }}
        transition={{ duration: 0.3, ease: [0.22, 1, 0.36, 1] }}
      >
        <header className="reader-bar">
          <span ref={progressRef} className="reader-progress" aria-hidden />
          <button type="button" className="reader-back" onClick={onClose}>
            <span aria-hidden>←</span> {settings.ui.readerBackLabel}
          </button>

          <div className="reader-bar__meta">
            {section && <span className="reader-bar__section">{section.title.toUpperCase()}</span>}
            {post.kicker && <span>· {post.kicker}</span>}
            <time>· {post.date.replace(/-/g, '.')}</time>
            <span className="reader-bar__extra">
              · {meta.wordCount} 字 · 约 {meta.readingMinutes} 分钟 · {views} 次阅读
            </span>
          </div>

          <div className="reader-bar__actions">
            <div className="reader-font-group" role="group" aria-label="正文字号">
              {(
                [
                  ['sm', 'A−', '较小字号'],
                  ['md', 'A', '标准字号'],
                  ['lg', 'A+', '较大字号'],
                ] as const
              ).map(([size, label, title]) => (
                <button
                  key={size}
                  type="button"
                  className={`reader-font-btn ${fontSize === size ? 'is-active' : ''}`}
                  aria-pressed={fontSize === size}
                  aria-label={title}
                  title={title}
                  onClick={() => handleFontSize(size)}
                >
                  {label}
                </button>
              ))}
            </div>
            {hasToc && (
              <button
                type="button"
                className="reader-action-btn reader-action-btn--toc"
                aria-expanded={tocOpenMobile}
                onClick={() => setTocOpenMobile((v) => !v)}
              >
                目录
              </button>
            )}
            <button
              type="button"
              className="reader-action-btn"
              onClick={handleCopyShareLink}
              title="复制本文永久分享链接"
            >
              {copiedLink ? '已复制链接 ✓' : '分享链接'}
            </button>
            <button type="button" className="reader-close" onClick={onClose} aria-label="Close reader">
              ×
            </button>
          </div>
        </header>

        <div className="reader-layout">
          {hasToc && (
            <aside className={`reader-toc ${tocOpenMobile ? 'is-mobile-open' : ''}`} aria-label="文章目录">
              <div className="reader-toc__title">OUTLINE · 目录</div>
              <ol className="reader-toc__list">
                {meta.headings.map((h) => (
                  <li key={h.id} className={`reader-toc__item is-lv${h.level}`}>
                    <button
                      type="button"
                      className={activeHeadingId === h.id ? 'is-active' : ''}
                      onClick={() => scrollToHeading(h.id)}
                    >
                      {h.text}
                    </button>
                  </li>
                ))}
              </ol>
            </aside>
          )}

          <div ref={scrollRef} tabIndex={-1} className="reader-scroll" data-scroll-zone="true">
            <div className="reader-content" data-font-size={fontSize}>
              <div className="reader-paper-header">
                <h1 className="reader-title">{post.title}</h1>
                <div className="reader-submeta">
                  <span>{post.date.replace(/-/g, '.')}</span>
                  <span>·</span>
                  <span>约 {meta.wordCount} 字</span>
                  <span>·</span>
                  <span>预计阅读 {meta.readingMinutes} 分钟</span>
                </div>
                {tags.length > 0 && (
                  <div className="reader-tags">
                    {tags.map((t) => (
                      <button
                        key={t}
                        type="button"
                        className="reader-tag"
                        onClick={() => onSelectTag(t)}
                      >
                        # {t}
                      </button>
                    ))}
                  </div>
                )}
              </div>

              {post.excerpt && <p className="reader-lead">{post.excerpt}</p>}

              {post.coverImageUrl && (
                <figure className="reader-figure">
                  <button
                    type="button"
                    className="paper-figure__zoom"
                    onClick={() => setLightbox({ src: post.coverImageUrl!, caption: post.title })}
                    title="点击放大查看"
                  >
                    <img src={post.coverImageUrl} alt={post.title} />
                  </button>
                </figure>
              )}

              <div className="reader-body">{renderedBody}</div>

              <footer className="reader-footer">
                <div className="reader-footer__stat">
                  <svg viewBox="0 0 16 16" fill="none" aria-hidden>
                    <path
                      d="M1.5 8s2.4-4 6.5-4 6.5 4 6.5 4-2.4 4-6.5 4-6.5-4-6.5-4Z"
                      stroke="currentColor"
                      strokeWidth="1.35"
                    />
                    <circle cx="8" cy="8" r="1.8" stroke="currentColor" strokeWidth="1.35" />
                  </svg>
                  <span>{views} 次阅读</span>
                </div>

                <div className="reader-footer__actions">
                  <button
                    type="button"
                    className="reader-share-btn"
                    onClick={handleCopyShareLink}
                  >
                    {copiedLink ? '链接已复制 ✓' : '复制文章链接'}
                  </button>

                  <motion.button
                    type="button"
                    className={`reader-like-btn ${liked ? 'is-liked' : ''}`}
                    onClick={onToggleLike}
                    whileTap={{ scale: 0.94 }}
                    aria-pressed={liked}
                    aria-label={liked ? '取消点赞' : '给这篇文章点赞'}
                  >
                    <motion.svg
                      viewBox="0 0 16 16"
                      fill="none"
                      aria-hidden
                      animate={liked ? { scale: [1, 1.28, 1] } : { scale: 1 }}
                      transition={{ duration: 0.32 }}
                    >
                      <path
                        d="M8 13.4s-5.2-3.2-5.2-6.8A3 3 0 0 1 8 4.4a3 3 0 0 1 5.2 2.2c0 3.6-5.2 6.8-5.2 6.8Z"
                        fill={liked ? 'currentColor' : 'none'}
                        stroke="currentColor"
                        strokeWidth="1.4"
                        strokeLinejoin="round"
                      />
                    </motion.svg>
                    <span>{liked ? '已喜欢' : '喜欢'}</span>
                    <span className="reader-like-btn__count">{likes}</span>
                  </motion.button>
                </div>
              </footer>

              {(prevPost || nextPost) && (
                <nav className="reader-pager" aria-label="同栏目上下篇">
                  {prevPost ? (
                    <button
                      type="button"
                      className="reader-pager__btn is-prev" aria-keyshortcuts="ArrowLeft"
                      onClick={() => onNavigatePost(prevPost)}
                    >
                      <span className="reader-pager__dir">← 较新一篇</span>
                      <span className="reader-pager__title">{prevPost.title}</span>
                    </button>
                  ) : (
                    <span />
                  )}
                  {nextPost && (
                    <button
                      type="button"
                      className="reader-pager__btn is-next" aria-keyshortcuts="ArrowRight"
                      onClick={() => onNavigatePost(nextPost)}
                    >
                      <span className="reader-pager__dir">较早一篇 →</span>
                      <span className="reader-pager__title">{nextPost.title}</span>
                    </button>
                  )}
                </nav>
              )}
            </div>
          </div>
        </div>
      </motion.article>

      {/* 图片点击放大灯箱 */}
      <AnimatePresence>
        {lightbox && (
          <motion.div
            className="paper-lightbox"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={() => setLightbox(null)}
          >
            <img src={lightbox.src} alt={lightbox.caption ?? ''} />
            {lightbox.caption && <div className="paper-lightbox__caption">{lightbox.caption}</div>}
          </motion.div>
        )}
      </AnimatePresence>
    </motion.div>
  );
}
