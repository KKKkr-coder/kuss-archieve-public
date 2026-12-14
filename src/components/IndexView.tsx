import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import type { PostItem, SectionItem, SiteSettings } from '../lib/types';
import ArticleStackCard from './ArticleStackCard';

type Props = {
  settings: SiteSettings;
  sections: SectionItem[];
  posts: PostItem[];
  likedIds: Set<string>;
  selectedSectionId: string;
  onCategoryChange: (id: string) => void;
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
  selectedSectionId,
  onCategoryChange,
  searchQuery,
  onSearchChange,
  onSelectPost,
  onGoToAbout,
}: Props) {
  const sidebarScroll = useAutoHideScroll();
  const gridScroll = useAutoHideScroll();
  const gridRef = useRef<HTMLDivElement>(null);
  const input = useRef<HTMLInputElement>(null);

  useEffect(() => {
    gridRef.current?.scrollTo({ top: 0 });
  }, [selectedSectionId, searchQuery]);

  useEffect(() => {
    const focusSearch = (e: KeyboardEvent) => {
      if (e.key !== '/' || e.ctrlKey || e.altKey || e.metaKey || e.isComposing ||
          document.querySelector('[aria-modal="true"]') ||
          (e.target as HTMLElement)?.closest('input, textarea, [contenteditable]')) return;
      e.preventDefault();
      input.current?.select();
    };
    window.addEventListener('keydown', focusSearch);
    return () => window.removeEventListener('keydown', focusSearch);
  }, []);

  const sectionMap = useMemo(() => new Map(sections.map(s => [s.id, s])), [sections]);
  // App 已按日期排序，切换栏目无需重新检索。
  const { entries, tags } = useMemo(() => {
    const frequency = new Map<string, number>();
    const entries = posts.map(post => {
      const labels = post.tags ?? [];
      for (const tag of labels) frequency.set(tag, (frequency.get(tag) ?? 0) + 1);
      const text = [post.title, post.excerpt, post.kicker, ...labels].join('\n').toLowerCase();
      return { post, text };
    });
    const tags = [...frequency].sort((a, b) => b[1] - a[1]).slice(0, 6);
    return { entries, tags };
  }, [posts]);

  const { matches, counts } = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    const exactTag = q.startsWith('#') && q.length > 1 ? q.slice(1) : '';
    const counts = new Map<string, number>();
    const matches: PostItem[] = [];
    for (const { post, text } of entries) {
      if (exactTag ? !post.tags?.some(t => t.toLowerCase() === exactTag) : !text.includes(q)) continue;
      matches.push(post);
      counts.set(post.sectionId, (counts.get(post.sectionId) ?? 0) + 1);
    }
    return { matches, counts };
  }, [entries, searchQuery]);
  const filteredPosts = useMemo(() => selectedSectionId === 'all' ? matches :
    matches.filter(p => p.sectionId === selectedSectionId), [matches, selectedSectionId]);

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
            {[null, ...sections].map(section => {
              const id = section?.id ?? 'all';
              const active = selectedSectionId === id;
              return (
                <li key={id}>
                  <button type="button" className={`index-cat-btn ${active ? 'is-active' : ''}`}
                    aria-pressed={active} onClick={() => onCategoryChange(id)}>
                    <span className="index-cat-btn__name">
                      {section ? <i className="index-cat-dot" style={{ background: section.paper, borderColor: section.accent }} />
                        : <i className="index-cat-dot index-cat-dot--all" />}
                      {section?.title ?? settings.ui.indexAllLabel}
                    </span>
                    <span className="index-cat-btn__count">{section ? counts.get(id) ?? 0 : matches.length}</span>
                  </button>
                </li>
              );
            })}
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
                ref={input}
                type="search"
                aria-keyshortcuts="/"
                onKeyDown={e => {
                  if (e.key === 'Escape' && !e.nativeEvent.isComposing) {
                    e.preventDefault();
                    if (searchQuery) onSearchChange('');
                    else e.currentTarget.blur();
                  }
                }}
                className="index-search__input"
                value={searchQuery}
                onChange={(e) => onSearchChange(e.target.value)}
                placeholder={settings.ui.searchPlaceholder}
                aria-label={settings.ui.searchPlaceholder}
              />
              {!searchQuery && <kbd aria-hidden>/</kbd>}
              {searchQuery && (
                <button
                  type="button"
                  className="index-search__clear"
                  onClick={() => { onSearchChange(''); input.current?.focus(); }}
                  aria-label="Clear search"
                >
                  ×
                </button>
              )}
            </div>
          </header>

          <div className="index-register">
            <span role="status" aria-label="匹配文章数">
              <b>{String(filteredPosts.length).padStart(2, '0')}</b> / {String(posts.length).padStart(2, '0')}
            </span>
            <div className="index-topics">
              {tags.map(([tag]) => {
                const active = searchQuery === `#${tag}`;
                return <button key={tag} type="button" aria-pressed={active}
                  onClick={() => onSearchChange(active ? '' : `#${tag}`)}>#{tag}</button>;
              })}
            </div>
          </div>

          <div
            ref={gridRef}
            className={`index-grid-scroll auto-scroll ${gridScroll.scrolling ? 'is-scrolling' : ''}`}
            data-scroll-zone="true"
            onScroll={gridScroll.onScroll}
          >
            {filteredPosts.length === 0 ? (
              <div className="empty-state">
                {settings.ui.emptyPostsText}
                {(searchQuery || selectedSectionId !== 'all') && (
                  <button className="index-reset" onClick={() => { onCategoryChange('all'); onSearchChange(''); }}>
                    ↺ {settings.ui.indexAllLabel}
                  </button>
                )}
              </div>
            ) : (
              <div className="index-grid">
                {filteredPosts.map((post) => (
                  <div key={post.id}>
                    <ArticleStackCard
                      post={post}
                      section={sectionMap.get(post.sectionId)}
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
