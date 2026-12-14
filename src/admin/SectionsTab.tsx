import { useState } from 'react';
import type { CoverArtKind, SectionItem } from '../lib/types';
import MagazineCover from '../components/MagazineCover';
import { adminApi, type MediaItem } from './adminApi';
import ImageField from './ImageField';

type Props = {
  sections: SectionItem[];
  brandLabel: string;
  media: MediaItem[];
  onRefresh: () => Promise<void>;
  onMediaUploaded: (item: MediaItem) => void;
  onNotify: (msg: string, isError?: boolean) => void;
};

type SectionDraft = Omit<SectionItem, 'id'> & { id?: string };

const ART_OPTIONS: Array<{ value: CoverArtKind; label: string }> = [
  { value: 'mountain', label: 'Mountain 山峰' },
  { value: 'orbit', label: 'Orbit 几何椭圆' },
  { value: 'sun', label: 'Sun 落日条纹' },
  { value: 'leaf', label: 'Leaf 枝叶' },
  { value: 'arches', label: 'Arches 拱门' },
  { value: 'waves', label: 'Waves 波纹' },
  { value: 'grid', label: 'Grid 点阵' },
  { value: 'moon', label: 'Moon 圆月' },
];

function emptySection(nextOrder: number): SectionDraft {
  return {
    slug: '',
    title: '',
    subtitle: '',
    description: '',
    vol: nextOrder,
    order: nextOrder,
    since: String(new Date().getFullYear()),
    art: 'arches',
    coverImageUrl: '',
    paper: '#EFE6D6',
    ink: '#1C1B19',
    accent: '#2140A8',
    accent2: '#1C1B19',
    status: 'published',
  };
}

export default function SectionsTab({
  sections,
  brandLabel,
  media,
  onRefresh,
  onMediaUploaded,
  onNotify,
}: Props) {
  const [editing, setEditing] = useState<SectionDraft | null>(() =>
    sections[0] ? { ...sections[0] } : null
  );
  const [saving, setSaving] = useState(false);

  const handleSave = async () => {
    if (!editing) return;
    if (!editing.title.trim()) {
      onNotify('请填写杂志栏目名称', true);
      return;
    }
    setSaving(true);
    try {
      if (editing.id) {
        await adminApi.updateSection(editing as SectionItem);
        onNotify('杂志栏目已更新');
      } else {
        const res = await adminApi.createSection(editing);
        setEditing({ ...res.section });
        onNotify('新杂志栏目已创建');
      }
      await onRefresh();
    } catch (err) {
      onNotify(err instanceof Error ? err.message : '保存失败', true);
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async () => {
    if (!editing?.id) return;
    if (
      !window.confirm(
        `确定删除杂志栏目「${editing.title}」吗？该栏目下的所有文章也会被一并删除！`
      )
    ) {
      return;
    }
    setSaving(true);
    try {
      await adminApi.deleteSection(editing.id);
      setEditing(null);
      onNotify('杂志栏目已删除');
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
          <span className="pane-list__title">杂志书架栏目 ({sections.length})</span>
          <button
            type="button"
            className="btn btn--primary"
            onClick={() => setEditing(emptySection(sections.length + 1))}
          >
            + 新杂志
          </button>
        </div>

        <div className="pane-list__items">
          {sections.map((s) => (
            <button
              key={s.id}
              type="button"
              className={`list-item ${editing?.id === s.id ? 'is-selected' : ''}`}
              onClick={() => setEditing({ ...s })}
            >
              <div className="list-item__row">
                <span className="list-item__title">
                  <i
                    className="swatch-dot"
                    style={{ background: s.paper, borderColor: s.accent }}
                  />
                  {s.title}
                </span>
                <span className={`badge badge--${s.status}`}>
                  {s.status === 'published' ? '已发布' : '草稿'}
                </span>
              </div>
              <div className="list-item__sub">
                <span>{s.subtitle}</span>
                <span>
                  VOL.{String(s.vol).padStart(2, '0')} · 排序 {s.order}
                </span>
              </div>
            </button>
          ))}
        </div>
      </aside>

      <section className="pane-editor">
        {!editing ? (
          <div className="pane-empty">选择左侧杂志编辑，或点击「+ 新杂志」添加新板块。</div>
        ) : (
          <div className="editor-form">
            <div className="editor-bar">
              <h2>{editing.id ? `编辑杂志：${editing.title}` : '新建杂志栏目'}</h2>
              <div className="editor-bar__actions">
                <select
                  className="select select--sm"
                  value={editing.status}
                  onChange={(e) =>
                    setEditing({ ...editing, status: e.target.value as 'published' | 'draft' })
                  }
                >
                  <option value="published">已发布（陈列在书架）</option>
                  <option value="draft">草稿（隐藏）</option>
                </select>
                {editing.id && (
                  <button
                    type="button"
                    className="btn btn--danger"
                    disabled={saving}
                    onClick={handleDelete}
                  >
                    删除栏目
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

            <div className="section-preview-layout">
              <div className="section-preview-box">
                <div className="section-preview-box__label">实时封面预览</div>
                <div className="section-preview-cover">
                  <MagazineCover
                    section={{
                      id: editing.id ?? 'preview',
                      ...editing,
                      title: editing.title || 'Untitled',
                      subtitle: editing.subtitle || '副标题',
                    }}
                    brandLabel={brandLabel}
                  />
                </div>
              </div>

              <div className="section-fields-col">
                <div className="grid-2">
                  <div className="field">
                    <label className="field__label">杂志名称（英文/主标题）</label>
                    <input
                      className="input"
                      value={editing.title}
                      onChange={(e) => setEditing({ ...editing, title: e.target.value })}
                      placeholder="Finance"
                    />
                  </div>
                  <div className="field">
                    <label className="field__label">中文副标题</label>
                    <input
                      className="input"
                      value={editing.subtitle}
                      onChange={(e) => setEditing({ ...editing, subtitle: e.target.value })}
                      placeholder="金融与投资观点"
                    />
                  </div>
                </div>

                <div className="grid-4">
                  <div className="field">
                    <label className="field__label">Slug</label>
                    <input
                      className="input"
                      value={editing.slug}
                      onChange={(e) => setEditing({ ...editing, slug: e.target.value })}
                      placeholder="finance"
                    />
                  </div>
                  <div className="field">
                    <label className="field__label">期号 VOL</label>
                    <input
                      type="number"
                      className="input"
                      value={editing.vol}
                      onChange={(e) => setEditing({ ...editing, vol: Number(e.target.value) || 1 })}
                    />
                  </div>
                  <div className="field">
                    <label className="field__label">书架排序</label>
                    <input
                      type="number"
                      className="input"
                      value={editing.order}
                      onChange={(e) =>
                        setEditing({ ...editing, order: Number(e.target.value) || 1 })
                      }
                    />
                  </div>
                  <div className="field">
                    <label className="field__label">创刊年份</label>
                    <input
                      className="input"
                      value={editing.since}
                      onChange={(e) => setEditing({ ...editing, since: e.target.value })}
                      placeholder="2024"
                    />
                  </div>
                </div>

                <div className="field">
                  <label className="field__label">栏目简介（展开杂志后显示在左侧）</label>
                  <textarea
                    className="textarea"
                    rows={3}
                    value={editing.description}
                    onChange={(e) => setEditing({ ...editing, description: e.target.value })}
                  />
                </div>
              </div>
            </div>

            <ImageField
              label="自定义封面图片（上传后覆盖内置几何插画；留空则使用下方版画配色）"
              value={editing.coverImageUrl ?? ''}
              media={media}
              onChange={(url) => setEditing({ ...editing, coverImageUrl: url })}
              onMediaUploaded={onMediaUploaded}
              onError={(msg) => onNotify(msg, true)}
            />

            <div className="grid-5">
              <div className="field">
                <label className="field__label">几何版画图案</label>
                <select
                  className="select"
                  value={editing.art}
                  onChange={(e) => setEditing({ ...editing, art: e.target.value as CoverArtKind })}
                >
                  {ART_OPTIONS.map((o) => (
                    <option key={o.value} value={o.value}>
                      {o.label}
                    </option>
                  ))}
                </select>
              </div>
              <div className="field">
                <label className="field__label">封面底色</label>
                <input
                  type="color"
                  className="color-input"
                  value={editing.paper}
                  onChange={(e) => setEditing({ ...editing, paper: e.target.value })}
                />
              </div>
              <div className="field">
                <label className="field__label">文字颜色</label>
                <input
                  type="color"
                  className="color-input"
                  value={editing.ink}
                  onChange={(e) => setEditing({ ...editing, ink: e.target.value })}
                />
              </div>
              <div className="field">
                <label className="field__label">图案主色</label>
                <input
                  type="color"
                  className="color-input"
                  value={editing.accent}
                  onChange={(e) => setEditing({ ...editing, accent: e.target.value })}
                />
              </div>
              <div className="field">
                <label className="field__label">图案辅色</label>
                <input
                  type="color"
                  className="color-input"
                  value={editing.accent2 ?? '#1C1B19'}
                  onChange={(e) => setEditing({ ...editing, accent2: e.target.value })}
                />
              </div>
            </div>
          </div>
        )}
      </section>
    </div>
  );
}
