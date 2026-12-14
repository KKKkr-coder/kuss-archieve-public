import { Component, lazy, Suspense, useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { AnimatePresence, LayoutGroup, motion } from 'motion/react';
import {
  claimSessionView,
  loadArchive,
  readLikedPostIds,
  recordPostView,
  togglePostLike,
  writeLikedPostIds,
} from './lib/api';
import type { ArchivePayload, PageKey, PostItem, SectionItem } from './lib/types';
import TopNav from './components/TopNav';
import ShelfView from './components/ShelfView';
import IndexView from './components/IndexView';
import AboutView from './components/AboutView';
import MagazineModal from './components/MagazineModal';

const ArticleReaderModal = lazy(() => import('./components/ArticleReaderModal'));

type ReaderBoundaryProps = {
  resetKey: string | null;
  onClose: () => void;
  children: ReactNode;
};

class ReaderErrorBoundary extends Component<ReaderBoundaryProps, { hasError: boolean }> {
  state = { hasError: false };

  static getDerivedStateFromError() {
    return { hasError: true };
  }

  componentDidUpdate(prevProps: ReaderBoundaryProps) {
    if (prevProps.resetKey !== this.props.resetKey && this.state.hasError) {
      this.setState({ hasError: false });
    }
  }

  render() {
    if (!this.state.hasError) return this.props.children;
    return (
      <div
        className="reader-backdrop"
        role="alertdialog"
        aria-modal="true"
        aria-label="文章阅读器加载失败"
        onClick={(e) => {
          if (e.target === e.currentTarget) this.props.onClose();
        }}
      >
        <div className="reader-error-card">
          <div className="reader-error-card__eyebrow">READER UNAVAILABLE</div>
          <h2 className="reader-error-card__title">文章阅读器加载失败</h2>
          <p className="reader-error-card__desc">
            网络波动或站点刚刚完成版本更新，刷新页面即可重新载入最新资源。
          </p>
          <div className="reader-error-card__actions">
            <button type="button" className="reader-action-btn" onClick={this.props.onClose}>
              关闭返回
            </button>
            <button
              type="button"
              className="reader-like-btn is-liked"
              onClick={() => window.location.reload()}
            >
              刷新页面
            </button>
          </div>
        </div>
      </div>
    );
  }
}

const PAGES: PageKey[] = ['all', 'index', 'about'];
const WHEEL_THRESHOLD = 150;
const TRANSITION_COOLDOWN_MS = 880;

function pageFromPathname(pathname: string): PageKey {
  const clean = pathname.replace(/\/+$/, '').toLowerCase();
  if (clean === '/index') return 'index';
  if (clean === '/about') return 'about';
  return 'all';
}

function postSlugFromPathname(pathname: string): string | null {
  const m = pathname.match(/^\/post\/([^/?#]+)\/?$/i);
  if (!m) return null;
  try {
    return decodeURIComponent(m[1]);
  } catch {
    return null;
  }
}

function pathForPage(page: PageKey): string {
  if (page === 'index') return '/index';
  if (page === 'about') return '/about';
  return '/';
}

const pageVariants = {
  enter: (dir: number) => ({
    y: dir > 0 ? '11vh' : '-11vh',
    opacity: 0,
    filter: 'blur(14px)',
    scale: 0.985,
  }),
  center: {
    y: 0,
    opacity: 1,
    filter: 'none',
    scale: 1,
  },
  exit: (dir: number) => ({
    y: dir > 0 ? '-11vh' : '11vh',
    opacity: 0,
    filter: 'blur(14px)',
    scale: 0.97,
  }),
};

export default function App() {
  const [data, setData] = useState<ArchivePayload | null>(null);
  const [page, setPage] = useState<PageKey>(() => pageFromPathname(window.location.pathname));
  const [direction, setDirection] = useState<number>(1);
  const [openSectionId, setOpenSectionId] = useState<string | null>(null);
  const [openPostId, setOpenPostId] = useState<string | null>(null);
  const [category, setCategory] = useState('all');
  const [indexQuery, setIndexQuery] = useState('');
  const [searchFocusTick, setSearchFocusTick] = useState(0);
  const [likedIds, setLikedIds] = useState<Set<string>>(() => readLikedPostIds());
  const [edgePull, setEdgePull] = useState<{ dir: 1 | -1; progress: number }>({ dir: 1, progress: 0 });

  const lockUntilRef = useRef<number>(0);
  const accumRef = useRef<number>(0);
  const decayTimerRef = useRef<number | null>(null);

  useEffect(() => {
    let active = true;
    loadArchive().then((payload) => {
      if (!active) return;
      setData(payload);
      document.title = payload.settings.siteName;
      const metaDesc = document.querySelector('meta[name="description"]');
      if (metaDesc) metaDesc.setAttribute('content', payload.settings.siteDescription);
      const themeMeta = document.querySelector('meta[name="theme-color"]');
      if (themeMeta) themeMeta.setAttribute('content', payload.settings.theme.wallColor);

      // 支持永久直链 /post/:slug 直接打开对应文章并记录一次阅读
      const initialSlug = postSlugFromPathname(window.location.pathname);
      if (initialSlug) {
        const matched = payload.posts.find(
          (p) => p.status === 'published' && p.slug === initialSlug
        );
        if (matched) {
          setOpenPostId(matched.id);
          document.title = `${matched.title} — ${payload.settings.siteName}`;
        }
      }
    });
    return () => {
      active = false;
    };
  }, []);

  const navigateTo = useCallback(
    (next: PageKey, pushHistory = true) => {
      if (pushHistory && window.location.pathname !== pathForPage(next)) {
        window.history.pushState(null, '', pathForPage(next));
      }
      if (page === next) return;
      setDirection(PAGES.indexOf(next) > PAGES.indexOf(page) ? 1 : -1);
      lockUntilRef.current = performance.now() + TRANSITION_COOLDOWN_MS;
      accumRef.current = 0;
      setEdgePull({ dir: 1, progress: 0 });
      setPage(next);
    },
    [page]
  );

  const patchPostMetrics = useCallback((postId: string, views: number, likes: number) => {
    setData((prev) => {
      if (!prev) return prev;
      return {
        ...prev,
        posts: prev.posts.map((p) => (p.id === postId ? { ...p, views, likes } : p)),
      };
    });
  }, []);

  const handleOpenPost = useCallback(
    (post: PostItem, pushHistory = true) => {
      setOpenPostId(post.id);
      if (pushHistory) {
        window.history.pushState(null, '', `/post/${encodeURIComponent(post.slug)}`);
      }
      if (data?.settings.siteName) {
        document.title = `${post.title} — ${data.settings.siteName}`;
      }
    },
    [data?.settings.siteName]
  );

  // 直链、历史导航和站内打开共用同一个会话计数入口。
  useEffect(() => {
    if (!openPostId || !claimSessionView(openPostId)) return;
    recordPostView(openPostId).then(res => {
      if (res) patchPostMetrics(openPostId, res.views, res.likes);
    });
  }, [openPostId, patchPostMetrics]);

  const handleClosePost = useCallback(() => {
    setOpenPostId(null);
    if (postSlugFromPathname(window.location.pathname)) {
      window.history.pushState(null, '', pathForPage(page));
    }
    if (data?.settings.siteName) {
      document.title = data.settings.siteName;
    }
  }, [data?.settings.siteName, page]);

  const handleToggleLike = useCallback(
    (post: PostItem) => {
      const alreadyLiked = likedIds.has(post.id);
      const delta: 1 | -1 = alreadyLiked ? -1 : 1;
      const nextLiked = new Set(likedIds);
      if (alreadyLiked) nextLiked.delete(post.id);
      else nextLiked.add(post.id);
      setLikedIds(nextLiked);
      writeLikedPostIds(nextLiked);

      const optimisticLikes = Math.max(0, (post.likes ?? 0) + delta);
      patchPostMetrics(post.id, post.views ?? 0, optimisticLikes);
      togglePostLike(post.id, delta).then((res) => {
        if (res) patchPostMetrics(post.id, res.views, res.likes);
      });
    },
    [likedIds, patchPostMetrics]
  );

  // 浏览器前进 / 后退同步（含 /post/:slug 永久直链）
  useEffect(() => {
    const onPopState = () => {
      const slug = postSlugFromPathname(window.location.pathname);
      if (slug && data) {
        const matched = data.posts.find((p) => p.status === 'published' && p.slug === slug);
        if (matched) {
          setOpenPostId(matched.id);
          document.title = `${matched.title} — ${data.settings.siteName}`;
          return;
        }
      }
      setOpenPostId(null);
      setOpenSectionId(null);
      if (data?.settings.siteName) document.title = data.settings.siteName;
      navigateTo(pageFromPathname(window.location.pathname), false);
    };
    window.addEventListener('popstate', onPopState);
    return () => window.removeEventListener('popstate', onPopState);
  }, [data, navigateTo]);

  // ESC 键、全局搜索快捷键（/ 或 Ctrl/Cmd+K）与 PageUp/PageDown
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.isComposing) return;
      if (e.key === 'Escape') {
        if (openPostId) {
          handleClosePost();
          return;
        }
        if (openSectionId) {
          setOpenSectionId(null);
          return;
        }
      }
      if (openPostId || openSectionId) return;

      if ((e.ctrlKey || e.metaKey) && !e.altKey && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        navigateTo('index');
        setSearchFocusTick((n) => n + 1);
        return;
      }

      const targetEl = e.target as HTMLElement | null;
      if (targetEl?.closest('input, textarea, select, [contenteditable]')) return;

      if (e.key === '/' && !e.ctrlKey && !e.altKey && !e.metaKey) {
        e.preventDefault();
        navigateTo('index');
        setSearchFocusTick((n) => n + 1);
        return;
      }

      const idx = PAGES.indexOf(page);
      if (e.key === 'PageDown' && idx < PAGES.length - 1) {
        e.preventDefault();
        navigateTo(PAGES[idx + 1]);
      } else if (e.key === 'PageUp' && idx > 0) {
        e.preventDefault();
        navigateTo(PAGES[idx - 1]);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [handleClosePost, navigateTo, openPostId, openSectionId, page]);

  // 滚轮 / 触控板边界感知纵向切换（防误触：优先内部滚动，到顶/到底继续推过阈值才换页）
  useEffect(() => {
    const resetAccum = () => {
      if (!accumRef.current) return;
      accumRef.current = 0;
      setEdgePull({ dir: 1, progress: 0 });
    };

    const onWheel = (e: WheelEvent) => {
      if (openPostId || openSectionId) return;
      if (e.ctrlKey || e.shiftKey) return;
      if (Math.abs(e.deltaX) > Math.abs(e.deltaY) * 1.15) return;
      if (Math.abs(e.deltaY) < 1) return;

      if (performance.now() < lockUntilRef.current) {
        e.preventDefault();
        return;
      }

      const dy = e.deltaY;
      const targetEl = e.target as HTMLElement | null;
      const scrollZone = targetEl?.closest('[data-scroll-zone="true"]') as HTMLElement | null;

      if (scrollZone && scrollZone.scrollHeight > scrollZone.clientHeight + 2) {
        const atTop = scrollZone.scrollTop <= 2;
        const atBottom = scrollZone.scrollTop + scrollZone.clientHeight >= scrollZone.scrollHeight - 2;
        if ((dy > 0 && !atBottom) || (dy < 0 && !atTop)) {
          resetAccum();
          return;
        }
      }

      const idx = PAGES.indexOf(page);
      const step = dy > 0 ? 1 : -1;
      const nextIdx = idx + step;
      if (nextIdx < 0 || nextIdx >= PAGES.length) {
        resetAccum();
        return;
      }

      // 已经到达边界，阻止默认过度滚动并累计阈值
      e.preventDefault();
      if (Math.sign(accumRef.current) !== 0 && Math.sign(accumRef.current) !== step) {
        accumRef.current = 0;
      }
      accumRef.current += step * Math.min(Math.abs(dy), 75);

      const progress = Math.min(1, Math.abs(accumRef.current) / WHEEL_THRESHOLD);
      setEdgePull({ dir: step as 1 | -1, progress });

      if (decayTimerRef.current !== null) window.clearTimeout(decayTimerRef.current);
      decayTimerRef.current = window.setTimeout(resetAccum, 420);

      if (Math.abs(accumRef.current) >= WHEEL_THRESHOLD) {
        if (decayTimerRef.current !== null) window.clearTimeout(decayTimerRef.current);
        navigateTo(PAGES[nextIdx]);
      }
    };

    window.addEventListener('wheel', onWheel, { passive: false });
    return () => {
      window.removeEventListener('wheel', onWheel);
      if (decayTimerRef.current !== null) window.clearTimeout(decayTimerRef.current);
    };
  }, [navigateTo, openPostId, openSectionId, page]);

  // 触屏上下轻扫切换（同样遵守内部滚动区边界）
  useEffect(() => {
    let startY = 0;
    let startX = 0;
    let zoneAtStart: HTMLElement | null = null;
    let canSwipeDown = false;
    let canSwipeUp = false;

    const onTouchStart = (e: TouchEvent) => {
      if (openPostId || openSectionId || e.touches.length !== 1) return;
      startY = e.touches[0].clientY;
      startX = e.touches[0].clientX;
      zoneAtStart = (e.target as HTMLElement | null)?.closest('[data-scroll-zone="true"]') as HTMLElement | null;
      if (!zoneAtStart || zoneAtStart.scrollHeight <= zoneAtStart.clientHeight + 2) {
        canSwipeUp = true;
        canSwipeDown = true;
      } else {
        canSwipeDown = zoneAtStart.scrollTop <= 2;
        canSwipeUp = zoneAtStart.scrollTop + zoneAtStart.clientHeight >= zoneAtStart.scrollHeight - 2;
      }
    };

    const onTouchEnd = (e: TouchEvent) => {
      if (openPostId || openSectionId || performance.now() < lockUntilRef.current) return;
      if (e.changedTouches.length !== 1) return;
      const dy = startY - e.changedTouches[0].clientY;
      const dx = startX - e.changedTouches[0].clientX;
      if (Math.abs(dy) < 70 || Math.abs(dy) < Math.abs(dx) * 1.4) return;
      const idx = PAGES.indexOf(page);
      if (dy > 0 && canSwipeUp && idx < PAGES.length - 1) {
        navigateTo(PAGES[idx + 1]);
      } else if (dy < 0 && canSwipeDown && idx > 0) {
        navigateTo(PAGES[idx - 1]);
      }
    };

    window.addEventListener('touchstart', onTouchStart, { passive: true });
    window.addEventListener('touchend', onTouchEnd, { passive: true });
    return () => {
      window.removeEventListener('touchstart', onTouchStart);
      window.removeEventListener('touchend', onTouchEnd);
    };
  }, [navigateTo, openPostId, openSectionId, page]);

  const publishedSections = useMemo<SectionItem[]>(() => {
    if (!data) return [];
    return data.sections
      .filter((s) => s.status === 'published')
      .sort((a, b) => a.order - b.order);
  }, [data?.sections]);

  const publishedPosts = useMemo<PostItem[]>(() => {
    if (!data) return [];
    return data.posts
      .filter((p) => p.status === 'published')
      .sort((a, b) => (a.date < b.date ? 1 : a.date > b.date ? -1 : 0));
  }, [data]);

  const postsBySection = useMemo<Record<string, PostItem[]>>(() => {
    const map: Record<string, PostItem[]> = {};
    for (const s of publishedSections) map[s.id] = [];
    for (const p of publishedPosts) {
      if (!map[p.sectionId]) map[p.sectionId] = [];
      map[p.sectionId].push(p);
    }
    return map;
  }, [publishedSections, publishedPosts]);

  const openSection = useMemo(
    () => publishedSections.find((s) => s.id === openSectionId) ?? null,
    [publishedSections, openSectionId]
  );

  const openPost = useMemo(
    () => (openPostId ? publishedPosts.find((p) => p.id === openPostId) ?? null : null),
    [publishedPosts, openPostId]
  );

  const openPostSection = useMemo(
    () => (openPost ? publishedSections.find((s) => s.id === openPost.sectionId) : undefined),
    [publishedSections, openPost]
  );

  const { prevPost, nextPost } = useMemo(() => {
    if (!openPost) return { prevPost: null, nextPost: null };
    const list = postsBySection[openPost.sectionId] ?? [];
    const idx = list.findIndex((p) => p.id === openPost.id);
    if (idx === -1) return { prevPost: null, nextPost: null };
    return {
      prevPost: idx > 0 ? list[idx - 1] : null,
      nextPost: idx < list.length - 1 ? list[idx + 1] : null,
    };
  }, [openPost, postsBySection]);

  if (!data) return null;

  const { settings } = data;
  const { theme } = settings;

  const themeVars = {
    '--wall': theme.wallColor,
    '--wall-deep': theme.wallDeepColor,
    '--cobalt': theme.accentColor,
    '--shelf': theme.shelfColor,
    '--cobalt-top': theme.shelfTopColor,
    '--cobalt-dark': theme.shelfDarkColor,
    '--ink': theme.inkColor,
    '--muted': theme.mutedColor,
    '--paper': theme.paperColor,
    '--grain-opacity': String(theme.grainOpacity),
    '--light-opacity': String(theme.lightSpotOpacity),
  } as React.CSSProperties;

  return (
    <LayoutGroup>
      <div className="stage" style={themeVars}>
        {/* 可由后台替换的背景图层 + 定向 studio 光照 + 纸面颗粒 */}
        {theme.backgroundImageUrl && (
          <img
            className="stage__bg-img"
            src={theme.backgroundImageUrl}
            alt=""
            style={{ opacity: theme.backgroundImageOpacity }}
            aria-hidden
          />
        )}
        <div className="stage__light" aria-hidden />

        {/* 固定极简顶部导航：仅保留 All / Index / About */}
        <TopNav
          activePage={page}
          navLabels={settings.nav}
          onNavigate={(next) => {
            setOpenPostId(null);
            setOpenSectionId(null);
            navigateTo(next);
          }}
        />

        {/* 三页纵向模糊切换容器 */}
        <div className="pages-viewport">
          <AnimatePresence mode="popLayout" custom={direction} initial={false}>
            <motion.div
              key={page}
              className="page-layer"
              custom={direction}
              variants={pageVariants}
              initial="enter"
              animate="center"
              exit="exit"
              transition={{ duration: 0.6, ease: [0.22, 1, 0.36, 1] }}
            >
              {page === 'all' && (
                <ShelfView
                  settings={settings}
                  sections={publishedSections}
                  postsBySection={postsBySection}
                  openSectionId={openSectionId}
                  onOpenSection={(sec) => setOpenSectionId(sec.id)}
                  onGoToIndex={() => navigateTo('index')}
                />
              )}

              {page === 'index' && (
                <IndexView
                  settings={settings}
                  sections={publishedSections}
                  posts={publishedPosts}
                  likedIds={likedIds}
                  selectedSectionId={category}
                  onCategoryChange={setCategory}
                  searchQuery={indexQuery}
                  onSearchChange={setIndexQuery}
                  searchFocusTick={searchFocusTick}
                  onSelectPost={handleOpenPost}
                  onGoToAbout={() => navigateTo('about')}
                />
              )}

              {page === 'about' && (
                <AboutView
                  settings={settings}
                  onGoToAll={() => navigateTo('all')}
                />
              )}
            </motion.div>
          </AnimatePresence>
        </div>

        {/* 边界推进时的细微进度指示条（提示用户继续滚动将切换页面） */}
        {edgePull.progress > 0.04 && (
          <div
            className={`edge-progress ${edgePull.dir > 0 ? 'is-bottom' : 'is-top'}`}
            style={{ transform: `scaleX(${edgePull.progress})` }}
            aria-hidden
          />
        )}

        {/* 杂志展开双栏视图 */}
        <AnimatePresence>
          {openSection && (
            <MagazineModal
              section={openSection}
              posts={postsBySection[openSection.id] ?? []}
              settings={settings}
              likedIds={likedIds}
              onClose={() => setOpenSectionId(null)}
              onSelectPost={handleOpenPost}
            />
          )}
        </AnimatePresence>

        {/* 完整文章阅读浮层 */}
        <ReaderErrorBoundary resetKey={openPostId} onClose={handleClosePost}>
          <Suspense fallback={<div className="reader-backdrop" role="status" aria-label="载入文章"><span className="reader-loader" /></div>}>
            <AnimatePresence>
              {openPost && (
                <ArticleReaderModal
                  post={openPost}
                  section={openPostSection}
                  settings={settings}
                  liked={likedIds.has(openPost.id)}
                  prevPost={prevPost}
                  nextPost={nextPost}
                  onToggleLike={() => handleToggleLike(openPost)}
                  onNavigatePost={handleOpenPost}
                  onSelectTag={(tag) => {
                    setOpenPostId(null);
                    setOpenSectionId(null);
                    setCategory('all');
                    setIndexQuery(`#${tag}`);
                    if (data?.settings.siteName) document.title = data.settings.siteName;
                    navigateTo('index');
                  }}
                  onClose={handleClosePost}
                />
              )}
            </AnimatePresence>
          </Suspense>
        </ReaderErrorBoundary>
      </div>
    </LayoutGroup>
  );
}
