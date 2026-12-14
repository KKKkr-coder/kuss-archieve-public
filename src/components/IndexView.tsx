import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import type { PostItem, SectionItem, SiteSettings } from '../lib/types';
import ArticleStackCard from './ArticleStackCard';

type Props = {
  settings: SiteSettings;
  sections: SectionItem[];
  posts: PostItem[];
  likedIds: Set<string>;
  searchQuery: string;
  onSearchChange: (q: string) => void;
  onSelectPost: (post: PostItem) => void;
  onGoToAbout: () => void;
};

/** 监听容器滚动状态：滚动时显示半透明指示条，停止 1 秒后自动淡出隐藏 */
function useAutoHideScroll() {
  const [scrolling, setScrolling] = useState(false);
  const timer = useRef<number | null>(null);

  const onScroll = useCallback(() => {
    setScrolling(true);
    if (timer.current !== null) window.clearTimeout(timer.current);
    timer.current = window.setTimeout(() => {
      setScrolling(false);
    }, 1000);
  }, []);

  useEffect(() => {
    return () => {
      if (timer.current !== null) window.clearTimeout(timer.current);
    };
  }, []);

  return { scrolling, onScroll };
}

/**
 * Index 页面 — 全站文章索引：
 * - 左侧分类栏：All + 自动同步全部杂志栏目；栏目过多时独立滚动，半透明自动隐藏滚动条；
 * - 右侧文章区：每排 5 篇（响应式自适应），默认按发布时间由新到旧排列，沿用混合堆叠报纸剪报卡片；
 * - 顶部保留极简搜索框（按标题与摘要基础过滤，不做复杂算法、不加热度/点赞/随机排序）。
 */
export default function IndexView({
  settings,
  sections,
  posts,
  likedIds,
  searchQuery,
  onSearchChange,
  onSelectPost,
  onGoToAbout,
}: Props) {
  const [selectedSectionId, setSelectedSectionId] = useState<string>('all');

  const sidebarScroll = useAutoHideScroll();
  const gridScroll = useAutoHideScroll();
  const gridRef = useRef<HTMLDivElement>(null);

  const sectionMap = useMemo(() => {
    const map: Record<string, SectionItem> = {};
    for (const s of sections) map[s.id] = s;
    return map;
  }, [sections]);

  const counts = useMemo(() => {
    const map: Record<string, number> = {};
    for (const p of posts) {
      map[p.sectionId] = (map[p.sectionId] ?? 0) + 1;
    }
    return map;
  }, [posts]);

  const filteredPosts = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return posts
      .filter((p) => (selectedSectionId === 'all' ? true : p.sectionId === selectedSectionId))
      .filter((p) => {
        if (!q) return true;
        return (
          p.title.toLowerCase().includes(q) ||
          p.excerpt.toLowerCase().includes(q) ||
          (p.kicker ?? '').toLowerCase().includes(q) ||
          (p.tags ?? []).some((t) => t.toLowerCase().includes(q))
        );
      })
      .sort((a, b) => (a.date < b.date ? 1 : a.date > b.date ? -1 : 0));
  }, [posts, selectedSectionId, searchQuery]);

  const selectCategory = (id: string) => {
    setSelectedSectionId(id);
    if (gridRef.current) {
      gridRef.current.scrollTo({ top: 0, behavior: 'smooth' });
    }
  };

  return (
    <div className="view view--index">
      <div className="index-shell">
        {/* 左侧分类栏（独立滚动 + 自动隐藏半透明滚动指示条） */}
        <aside
          className={`index-sidebar auto-scroll ${sidebarScroll.scrolling ? 'is-scrolling' : ''}`}
          data-scroll-zone="true"
          onScroll={sidebarScroll.onScroll}
          aria-label="Categories"
        >
          <div className="index-sidebar__label">{settings.ui.indexSidebarHeading}</div>
          <ul className="index-cat-list">
            <li>
              <button
                type="button"
                className={`index-cat-btn ${selectedSectionId === 'all' ? 'is-active' : ''}`}
                onClick={() => selectCategory('all')}
              >
                <span className="index-cat-btn__name">
                  <i className="index-cat-dot index-cat-dot--all" />
                  {settings.ui.indexAllLabel}
                </span>
                <span className="index-cat-btn__count">{posts.length}</span>
              </button>
            </li>
            {sections.map((s) => (
              <li key={s.id}>
                <button
                  type="button"
                  className={`index-cat-btn ${selectedSectionId === s.id ? 'is-active' : ''}`}
                  onClick={() => selectCategory(s.id)}
                >
                  <span className="index-cat-btn__name">
                    <i className="index-cat-dot" style={{ background: s.paper, borderColor: s.accent }} />
                    {s.title}
                  </span>
                  <span className="index-cat-btn__count">{counts[s.id] ?? 0}</span>
                </button>
              </li>
            ))}
          </ul>
        </aside>

        {/* 右侧文章索引工作区 */}
        <main className="index-main">
          <header className="index-header">
            <div>
              <h1 className="index-header__title">{settings.ui.indexTitle}</h1>
              <p className="index-header__sub">{settings.ui.indexSubtitle}</p>
            </div>

            <div className="index-search">
              <svg className="index-search__icon" viewBox="0 0 20 20" fill="none" aria-hidden>
                <circle cx="9" cy="9" r="6" stroke="currentColor" strokeWidth="1.5" />
                <path d="M13.5 13.5L17.5 17.5" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" />
              </svg>
              <input
                type="search"
                className="index-search__input"
                value={searchQuery}
                onChange={(e) => onSearchChange(e.target.value)}
                placeholder={settings.ui.searchPlaceholder}
                aria-label={settings.ui.searchPlaceholder}
              />
              {searchQuery && (
                <button
                  type="button"
                  className="index-search__clear"
                  onClick={() => onSearchChange('')}
                  aria-label="Clear search"
                >
                  ×
                </button>
              )}
            </div>
          </header>

          <div
            ref={gridRef}
            className={`index-grid-scroll auto-scroll ${gridScroll.scrolling ? 'is-scrolling' : ''}`}
            data-scroll-zone="true"
            onScroll={gridScroll.onScroll}
          >
            {filteredPosts.length === 0 ? (
              <div className="empty-state">{settings.ui.emptyPostsText}</div>
            ) : (
              <div className="index-grid">
                {filteredPosts.map((post) => (
                  <div key={post.id}>
                    <ArticleStackCard
                      post={post}
                      section={sectionMap[post.sectionId]}
                      showSectionTag={selectedSectionId === 'all'}
                      liked={likedIds.has(post.id)}
                      onSelect={onSelectPost}
                    />
                  </div>
                ))}
              </div>
            )}

            <div className="index-bottom-cue">
              <button type="button" className="scroll-cue scroll-cue--inline" onClick={onGoToAbout}>
                <span>{settings.ui.scrollToAboutHint}</span>
                <span aria-hidden>↓</span>
              </button>
            </div>
          </div>
        </main>
      </div>
    </div>
  );
}
