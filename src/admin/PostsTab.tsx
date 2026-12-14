import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import type { PostItem, SectionItem } from '../lib/types';
import { extractDocumentMeta, renderMarkdown } from '../lib/markdown';
import { adminApi, type MediaItem } from './adminApi';
import ImageField from './ImageField';
import BlockEditor, { MIME_MEDIA_JSON } from './BlockEditor';

type Props = {
  posts: PostItem[];
  sections: SectionItem[];
  media: MediaItem[];
  onRefresh: () => Promise<void>;
  onMediaUploaded: (item: MediaItem) => void;
  onNotify: (msg: string, isError?: boolean) => void;
  onDirtyChange?: (dirty: boolean) => void;
};

type PostDraft = Omit<PostItem, 'id'> & { id?: string };
type EditorMode = 'blocks' | 'preview' | 'source';
type StoredLocalDraft = {
  savedAt: number;
  draft: PostDraft;
  tagsText: string;
};

const DRAFT_STORAGE_PREFIX = 'kuss_admin_post_draft_v1:';

function draftStorageKey(postId?: string): string {
  return `${DRAFT_STORAGE_PREFIX}${postId || 'new'}`;
}

function serializeDraft(draft: PostDraft, tagsText: string): string {
  return JSON.stringify({
    slug: draft.slug ?? '',
    sectionId: draft.sectionId ?? '',
    title: draft.title ?? '',
    kicker: draft.kicker ?? '',
    date: draft.date ?? '',
    excerpt: draft.excerpt ?? '',
    coverImageUrl: draft.coverImageUrl ?? '',
    previewPages: [draft.previewPages?.[0] ?? '', draft.previewPages?.[1] ?? ''],
    bodyMarkdown: draft.bodyMarkdown ?? '',
    status: draft.status,
    tagsText,
  });
}

function readLocalDraft(postId?: string): StoredLocalDraft | null {
  try {
    const raw = window.localStorage.getItem(draftStorageKey(postId));
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<StoredLocalDraft>;
    if (!parsed || typeof parsed.savedAt !== 'number' || !parsed.draft || typeof parsed.tagsText !== 'string') {
      return null;
    }
    return parsed as StoredLocalDraft;
  } catch {
    return null;
  }
}

function writeLocalDraft(postId: string | undefined, draft: PostDraft, tagsText: string): number | null {
  try {
    const savedAt = Date.now();
    window.localStorage.setItem(draftStorageKey(postId), JSON.stringify({ savedAt, draft, tagsText }));
    return savedAt;
  } catch {
    return null;
  }
}

function clearLocalDraft(postId?: string) {
  try {
    window.localStorage.removeItem(draftStorageKey(postId));
  } catch {
    // 忽略本地存储受限环境
  }
}

function formatClock(ts: number): string {
  const d = new Date(ts);
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${pad(d.getHours())}:${pad(d.getMinutes())}:${pad(d.getSeconds())}`;
}

function clonePostToDraft(p: PostItem): PostDraft {
  return {
    ...p,
    previewPages: [p.previewPages[0] ?? '', p.previewPages[1] ?? ''],
    tags: [...(p.tags ?? [])],
  };
}

function emptyPost(defaultSectionId: string): PostDraft {
  return {
    slug: '',
    sectionId: defaultSectionId,
    title: '',
    kicker: '',
    date: new Date().toISOString().slice(0, 10),
    excerpt: '',
    coverImageUrl: '',
    previewPages: ['', ''],
    bodyMarkdown: '',
    tags: [],
    status: 'draft',
  };
}

function mediaKind(item: MediaItem): 'image' | 'video' | 'pdf' {
  if (item.contentType.startsWith('video/') || /\.(mp4|webm|mov)$/i.test(item.key)) return 'video';
  if (item.contentType === 'application/pdf' || /\.pdf$/i.test(item.key)) return 'pdf';
  return 'image';
}

export default function PostsTab({
  posts,
  sections,
  media,
  onRefresh,
  onMediaUploaded,
  onNotify,
  onDirtyChange,
}: Props) {
  const initialDraft = posts[0] ? clonePostToDraft(posts[0]) : null;
  const initialTags = (posts[0]?.tags ?? []).join(', ');
  const initialBaseline = initialDraft ? serializeDraft(initialDraft, initialTags) : '';

  const [filterSection, setFilterSection] = useState<string>('all');
  const [editing, setEditing] = useState<PostDraft | null>(() => initialDraft);
  const [tagsText, setTagsText] = useState<string>(() => initialTags);
  const [baselineSnap, setBaselineSnap] = useState<string>(() => initialBaseline);
  const [pendingRecovery, setPendingRecovery] = useState<StoredLocalDraft | null>(() => {
    if (!initialDraft) return null;
    const saved = readLocalDraft(initialDraft.id);
    return saved && serializeDraft(saved.draft, saved.tagsText) !== initialBaseline ? saved : null;
  });
  const [localSavedAt, setLocalSavedAt] = useState<number | null>(null);
  const [mode, setMode] = useState<EditorMode>('blocks');
  const [showMediaDock, setShowMediaDock] = useState(false);
  const [saving, setSaving] = useState(false);

  const currentSnap = useMemo(
    () => (editing ? serializeDraft(editing, tagsText) : ''),
    [editing, tagsText]
  );
  const isDirty = Boolean(editing && currentSnap !== baselineSnap);

  const editSessionRef = useRef(0);
  const latestDraftRef = useRef({ editing, tagsText, isDirty, hasPendingRecovery: Boolean(pendingRecovery) });
  latestDraftRef.current = { editing, tagsText, isDirty, hasPendingRecovery: Boolean(pendingRecovery) };

  useEffect(() => {
    onDirtyChange?.(isDirty);
  }, [isDirty, onDirtyChange]);

  useEffect(() => {
    return () => {
      const { editing: curr, tagsText: currTags, isDirty: currDirty, hasPendingRecovery } = latestDraftRef.current;
      if (curr && currDirty && !hasPendingRecovery) {
        writeLocalDraft(curr.id, curr, currTags);
      }
      onDirtyChange?.(false);
    };
  }, [onDirtyChange]);

  // 存在未保存修改且无待决策恢复草稿时，防抖写入按文章 ID 隔离的本地草稿缓存，避免刷新或误关丢失
  useEffect(() => {
    if (!editing || !isDirty || pendingRecovery) return;
    const timer = window.setTimeout(() => {
      const ts = writeLocalDraft(editing.id, editing, tagsText);
      if (ts) setLocalSavedAt(ts);
    }, 500);
    return () => window.clearTimeout(timer);
  }, [editing, tagsText, isDirty, pendingRecovery]);

  const sectionMap = useMemo(() => {
    const m: Record<string, SectionItem> = {};
    for (const s of sections) m[s.id] = s;
    return m;
  }, [sections]);

  const filtered = useMemo(
    () => posts.filter((p) => (filterSection === 'all' ? true : p.sectionId === filterSection)),
    [posts, filterSection]
  );

  const docMeta = useMemo(
    () => (editing ? extractDocumentMeta(editing.bodyMarkdown, 'preview-') : null),
    [editing]
  );

  const flushCurrentIfDirty = () => {
    if (editing && isDirty && !pendingRecovery) {
      writeLocalDraft(editing.id, editing, tagsText);
    }
  };

  const loadDraftIntoEditor = (nextDraft: PostDraft, nextTags: string) => {
    editSessionRef.current += 1;
    const nextBase = serializeDraft(nextDraft, nextTags);
    const saved = readLocalDraft(nextDraft.id);
    setEditing(nextDraft);
    setTagsText(nextTags);
    setBaselineSnap(nextBase);
    setLocalSavedAt(null);
    setPendingRecovery(
      saved && serializeDraft(saved.draft, saved.tagsText) !== nextBase ? saved : null
    );
  };

  const selectPost = (p: PostItem) => {
    if (saving || editing?.id === p.id) return;
    flushCurrentIfDirty();
    loadDraftIntoEditor(clonePostToDraft(p), (p.tags ?? []).join(', '));
  };

  const startNew = () => {
    if (saving) return;
    flushCurrentIfDirty();
    loadDraftIntoEditor(
      emptyPost(filterSection !== 'all' ? filterSection : sections[0]?.id ?? ''),
      ''
    );
  };

  const handleRestoreRecovery = () => {
    if (!pendingRecovery) return;
    setEditing({
      ...pendingRecovery.draft,
      previewPages: [
        pendingRecovery.draft.previewPages?.[0] ?? '',
        pendingRecovery.draft.previewPages?.[1] ?? '',
      ],
      tags: [...(pendingRecovery.draft.tags ?? [])],
    });
    setTagsText(pendingRecovery.tagsText);
    setLocalSavedAt(pendingRecovery.savedAt);
    setPendingRecovery(null);
    onNotify('已恢复本地草稿，确认无误后请点击保存');
  };

  const handleDiscardRecovery = () => {
    if (!editing) return;
    clearLocalDraft(editing.id);
    setPendingRecovery(null);
    setLocalSavedAt(null);
    onNotify('已丢弃该篇本地草稿');
  };

  const handleSave = useCallback(async () => {
    if (!editing || saving) return;
    if (!editing.title.trim()) {
      onNotify('请填写文章标题', true);
      return;
    }
    if (!editing.sectionId) {
      onNotify('请先选择所属杂志栏目', true);
      return;
    }
    const parsedTags = tagsText
      .split(/[,，]/)
      .map((s) => s.trim())
      .filter(Boolean);
    const payload: PostDraft = { ...editing, tags: parsedTags };
    const prevKeyId = editing.id;
    const sessionAtStart = editSessionRef.current;

    setSaving(true);
    try {
      if (payload.id) {
        await adminApi.updatePost(payload as PostItem);
        clearLocalDraft(payload.id);
        if (editSessionRef.current === sessionAtStart) {
          setBaselineSnap(serializeDraft(payload, tagsText));
          setLocalSavedAt(null);
          setPendingRecovery(null);
        }
        onNotify('文章已更新');
      } else {
        const res = await adminApi.createPost(payload);
        const createdDraft = clonePostToDraft(res.post);
        const createdTags = (res.post.tags ?? []).join(', ');
        clearLocalDraft(prevKeyId);
        clearLocalDraft(res.post.id);
        if (editSessionRef.current === sessionAtStart) {
          setEditing(createdDraft);
          setTagsText(createdTags);
          setBaselineSnap(serializeDraft(createdDraft, createdTags));
          setLocalSavedAt(null);
          setPendingRecovery(null);
        }
        onNotify('新文章已创建');
      }
      await onRefresh();
    } catch (err) {
      onNotify(err instanceof Error ? err.message : '保存失败', true);
    } finally {
      setSaving(false);
    }
  }, [editing, saving, tagsText, onNotify, onRefresh]);

  const saveRef = useRef(handleSave);
  saveRef.current = handleSave;

  // 支持 Ctrl/Cmd + S 快速保存文章
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && !e.altKey && e.key.toLowerCase() === 's') {
        e.preventDefault();
        void saveRef.current();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, []);

  const handleDelete = async () => {
    if (!editing?.id) return;
    if (!window.confirm(`确定删除文章「${editing.title}」吗？此操作不可恢复。`)) return;
    const deletedId = editing.id;
    setSaving(true);
    try {
      await adminApi.deletePost(deletedId);
      clearLocalDraft(deletedId);
      setEditing(null);
      setTagsText('');
      setBaselineSnap('');
      setLocalSavedAt(null);
      setPendingRecovery(null);
      onNotify('文章已删除');
      await onRefresh();
    } catch (err) {
      onNotify(err instanceof Error ? err.message : '删除失败', true);
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="split-pane">
      <aside className="pane-list">
        <div className="pane-list__top">
          <select
            className="select"
            value={filterSection}
            onChange={(e) => setFilterSection(e.target.value)}
          >
            <option value="all">全部栏目 ({posts.length})</option>
            {sections.map((s) => (
              <option key={s.id} value={s.id}>
                {s.title}
              </option>
            ))}
          </select>
          <button type="button" className="btn btn--primary" disabled={saving} onClick={startNew}>
            + 新文章
          </button>
        </div>

        <div className="pane-list__items">
          {filtered.map((p) => (
            <button
              key={p.id}
              type="button"
              className={`list-item ${editing?.id === p.id ? 'is-selected' : ''}`}
              onClick={() => selectPost(p)}
            >
              <div className="list-item__row">
                <span className="list-item__title">{p.title}</span>
                <span className={`badge badge--${p.status}`}>
                  {p.status === 'published' ? '已发布' : '草稿'}
                </span>
              </div>
              <div className="list-item__sub">
                <span>{sectionMap[p.sectionId]?.title ?? p.sectionId}</span>
                <span>
                  阅读 {p.views ?? 0} · 赞 {p.likes ?? 0} · {p.date}
                </span>
              </div>
            </button>
          ))}
        </div>
      </aside>

      <section className="pane-editor">
        {!editing ? (
          <div className="pane-empty">选择左侧文章进行编辑，或点击「+ 新文章」。</div>
        ) : (
          <div className="editor-form">
            <div className="editor-bar">
              <div>
                <h2>{editing.id ? '编辑文章' : '新建文章'}</h2>
                <p className="editor-bar__desc">
                  {editing.id
                    ? `累计访问 ${editing.views ?? 0} 次 · 累计点赞 ${editing.likes ?? 0} 次 · `
                    : ''}
                  正文约 {docMeta?.wordCount ?? 0} 字 · 预计阅读 {docMeta?.readingMinutes ?? 1} 分钟
                  {editing.slug ? ` · 直链 /post/${editing.slug}` : ''}
                  {isDirty && (
                    <span className="editor-dirty-hint">
                      {' '}
                      · 有未保存更改（Ctrl/⌘+S 保存
                      {localSavedAt ? ` · 已本地暂存 ${formatClock(localSavedAt)}` : ''}）
                    </span>
                  )}
                </p>
              </div>
              <div className="editor-bar__actions">
                <select
                  className="select select--sm"
                  value={editing.status}
                  onChange={(e) =>
                    setEditing({ ...editing, status: e.target.value as 'published' | 'draft' })
                  }
                >
                  <option value="published">已发布（公开可见）</option>
                  <option value="draft">草稿（仅后台可见）</option>
                </select>
                {editing.id && (
                  <button
                    type="button"
                    className="btn btn--danger"
                    disabled={saving}
                    onClick={handleDelete}
                  >
                    删除
                  </button>
                )}
                <button
                  type="button"
                  className="btn btn--primary"
                  disabled={saving}
                  onClick={handleSave}
                >
                  {saving ? '保存中…' : '保存更改'}
                </button>
              </div>
            </div>

            {pendingRecovery && (
              <div className="draft-recovery-banner" role="status">
                <div className="draft-recovery-banner__text">
                  检测到这篇内容有本地未保存草稿（暂存于 {formatClock(pendingRecovery.savedAt)}），是否恢复？
                </div>
                <div className="draft-recovery-banner__actions">
                  <button
                    type="button"
                    className="btn btn--primary btn--xs"
                    onClick={handleRestoreRecovery}
                  >
                    恢复草稿
                  </button>
                  <button
                    type="button"
                    className="btn btn--secondary btn--xs"
                    onClick={handleDiscardRecovery}
                  >
                    丢弃本地草稿
                  </button>
                </div>
              </div>
            )}

            <div className="grid-2">
              <div className="field">
                <label className="field__label">文章标题</label>
                <input
                  className="input"
                  value={editing.title}
                  onChange={(e) => setEditing({ ...editing, title: e.target.value })}
                  placeholder="例如：利率拐点之后"
                />
              </div>
              <div className="field">
                <label className="field__label">所属杂志栏目</label>
                <select
                  className="select"
                  value={editing.sectionId}
                  onChange={(e) => setEditing({ ...editing, sectionId: e.target.value })}
                >
                  {sections.map((s) => (
                    <option key={s.id} value={s.id}>
                      {s.title}（{s.subtitle}）
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div className="grid-4">
              <div className="field">
                <label className="field__label">Slug（分享网址标识）</label>
                <input
                  className="input"
                  value={editing.slug}
                  onChange={(e) => setEditing({ ...editing, slug: e.target.value })}
                  placeholder="留空自动生成"
                />
              </div>
              <div className="field">
                <label className="field__label">报头小标签（Kicker）</label>
                <input
                  className="input"
                  value={editing.kicker ?? ''}
                  onChange={(e) => setEditing({ ...editing, kicker: e.target.value })}
                  placeholder="论文 / 观点 / 笔记"
                />
              </div>
              <div className="field">
                <label className="field__label">发布日期</label>
                <input
                  type="date"
                  className="input"
                  value={editing.date}
                  onChange={(e) => setEditing({ ...editing, date: e.target.value })}
                />
              </div>
              <div className="field">
                <label className="field__label">文章标签（逗号分隔）</label>
                <input
                  className="input"
                  value={tagsText}
                  onChange={(e) => setTagsText(e.target.value)}
                  placeholder="宏观, 论文笔记, AI"
                />
              </div>
            </div>

            <ImageField
              label="文章封面图（可选；不填则显示报纸报头样式）"
              value={editing.coverImageUrl ?? ''}
              media={media}
              onChange={(url) => setEditing({ ...editing, coverImageUrl: url })}
              onMediaUploaded={onMediaUploaded}
              onError={(msg) => onNotify(msg, true)}
            />

            <div className="field">
              <label className="field__label">摘要 / 报纸导语（显示在剪报正面及正文开头）</label>
              <textarea
                className="textarea"
                rows={2}
                value={editing.excerpt}
                onChange={(e) => setEditing({ ...editing, excerpt: e.target.value })}
              />
            </div>

            <div className="grid-2">
              <div className="field">
                <label className="field__label">堆叠纸页预览 · 第 2 页摘录</label>
                <textarea
                  className="textarea"
                  rows={2}
                  value={editing.previewPages[0]}
                  onChange={(e) =>
                    setEditing({
                      ...editing,
                      previewPages: [e.target.value, editing.previewPages[1]],
                    })
                  }
                />
              </div>
              <div className="field">
                <label className="field__label">堆叠纸页预览 · 第 3 页摘录</label>
                <textarea
                  className="textarea"
                  rows={2}
                  value={editing.previewPages[1]}
                  onChange={(e) =>
                    setEditing({
                      ...editing,
                      previewPages: [editing.previewPages[0], e.target.value],
                    })
                  }
                />
              </div>
            </div>

            {/* 正文编辑器：可视化拖拽积木 / 实时成文预览 / Markdown 源码 */}
            <div className="field">
              <div className="field__label-row">
                <label className="field__label">正文排版与媒体编辑</label>
                <div className="editor-mode-bar">
                  {media.length > 0 && mode === 'blocks' && (
                    <button
                      type="button"
                      className={`btn btn--secondary btn--xs ${showMediaDock ? 'is-on' : ''}`}
                      onClick={() => setShowMediaDock((v) => !v)}
                    >
                      {showMediaDock ? '收起媒体抽屉' : `从媒体库拖入 (${media.length})`}
                    </button>
                  )}
                  <div className="mode-switch">
                    {(
                      [
                        ['blocks', '可视化拖拽'],
                        ['preview', '成品预览'],
                        ['source', 'Markdown 源码'],
                      ] as const
                    ).map(([m, label]) => (
                      <button
                        key={m}
                        type="button"
                        className={`mode-switch__btn ${mode === m ? 'is-active' : ''}`}
                        onClick={() => setMode(m)}
                      >
                        {label}
                      </button>
                    ))}
                  </div>
                </div>
              </div>

              {/* 可直接拖入正文的 R2 媒体抽屉 */}
              {mode === 'blocks' && showMediaDock && media.length > 0 && (
                <div className="media-dock" aria-label="可拖拽媒体抽屉">
                  <div className="media-dock__hint">
                    按住下方任意已上传的 R2 图片 / 视频 / PDF，直接拖到下方正文任意两段之间即可放入：
                  </div>
                  <div className="media-dock__strip">
                    {media.map((item) => {
                      const kind = mediaKind(item);
                      return (
                        <div
                          key={item.key}
                          className="media-dock__chip"
                          draggable
                          onDragStart={(e) => {
                            e.dataTransfer.setData(MIME_MEDIA_JSON, JSON.stringify(item));
                            e.dataTransfer.effectAllowed = 'copy';
                          }}
                          title="按住拖入下方正文"
                        >
                          {kind === 'image' && <img src={item.url} alt="" draggable={false} />}
                          {kind === 'video' && <span className="media-dock__badge">VIDEO</span>}
                          {kind === 'pdf' && <span className="media-dock__badge">PDF</span>}
                          <span className="media-dock__name">{item.key.split('/').pop()}</span>
                        </div>
                      );
                    })}
                  </div>
                </div>
              )}

              {mode === 'blocks' && (
                <BlockEditor
                  postKey={editing.id ?? 'new-post'}
                  markdown={editing.bodyMarkdown}
                  onChangeMarkdown={(nextMd) =>
                    setEditing((curr) => (curr ? { ...curr, bodyMarkdown: nextMd } : curr))
                  }
                  onMediaUploaded={onMediaUploaded}
                  onNotify={onNotify}
                />
              )}

              {mode === 'preview' && (
                <div className="md-preview md-preview--full">
                  {renderMarkdown(editing.bodyMarkdown, { idPrefix: 'preview-' })}
                </div>
              )}

              {mode === 'source' && (
                <textarea
                  className="textarea textarea--mono"
                  rows={22}
                  value={editing.bodyMarkdown}
                  onChange={(e) => setEditing({ ...editing, bodyMarkdown: e.target.value })}
                  placeholder="直接编辑 Markdown 源码（切回「可视化拖拽」时会自动双向同步）"
                />
              )}
            </div>
          </div>
        )}
      </section>
    </div>
  );
}
