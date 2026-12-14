import type { SiteSettings, SocialLink } from '../lib/types';
import type { MediaItem } from './adminApi';
import ImageField from './ImageField';

type Props = {
  settings: SiteSettings;
  media: MediaItem[];
  saving: boolean;
  onChange: (next: SiteSettings) => void;
  onSave: () => Promise<void>;
  onMediaUploaded: (item: MediaItem) => void;
  onNotify: (msg: string, isError?: boolean) => void;
};

export default function AboutTab({
  settings,
  media,
  saving,
  onChange,
  onSave,
  onMediaUploaded,
  onNotify,
}: Props) {
  const { about } = settings;
  const setAbout = <K extends keyof SiteSettings['about']>(
    key: K,
    val: SiteSettings['about'][K]
  ) => onChange({ ...settings, about: { ...about, [key]: val } });

  const updateSocial = (idx: number, patch: Partial<SocialLink>) => {
    const next = about.socials.map((item, i) => (i === idx ? { ...item, ...patch } : item));
    setAbout('socials', next);
  };

  return (
    <div className="single-pane">
      <div className="editor-bar">
        <div>
          <h2>About 关于页面</h2>
          <p className="editor-bar__desc">编辑头像、个人介绍、社交媒体账号与联系方式。</p>
        </div>
        <button type="button" className="btn btn--primary" disabled={saving} onClick={onSave}>
          {saving ? '保存中…' : '保存 About'}
        </button>
      </div>

      <section className="card-section">
        <h3>基本信息与头像</h3>
        <ImageField
          label="个人头像照片（留空则显示下方字母徽标）"
          value={about.avatarUrl ?? ''}
          media={media}
          onChange={(url) => setAbout('avatarUrl', url)}
          onMediaUploaded={onMediaUploaded}
          onError={(msg) => onNotify(msg, true)}
        />

        <div className="grid-4">
          <div className="field">
            <label className="field__label">顶部眉标</label>
            <input
              className="input"
              value={about.eyebrow}
              onChange={(e) => setAbout('eyebrow', e.target.value)}
            />
          </div>
          <div className="field">
            <label className="field__label">主称呼</label>
            <input
              className="input"
              value={about.heading}
              onChange={(e) => setAbout('heading', e.target.value)}
            />
          </div>
          <div className="field">
            <label className="field__label">无图字母徽标</label>
            <input
              className="input"
              maxLength={2}
              value={about.avatarMonogram}
              onChange={(e) => setAbout('avatarMonogram', e.target.value)}
            />
          </div>
          <div className="field">
            <label className="field__label">身份 / 副标题</label>
            <input
              className="input"
              value={about.role}
              onChange={(e) => setAbout('role', e.target.value)}
            />
          </div>
        </div>
      </section>

      <section className="card-section">
        <div className="field__label-row">
          <h3>个人介绍段落</h3>
          <button
            type="button"
            className="btn btn--secondary"
            onClick={() => setAbout('bioParagraphs', [...about.bioParagraphs, ''])}
          >
            + 添加段落
          </button>
        </div>
        {about.bioParagraphs.map((para, idx) => (
          <div key={idx} className="repeat-row">
            <textarea
              className="textarea"
              rows={2}
              value={para}
              onChange={(e) => {
                const next = [...about.bioParagraphs];
                next[idx] = e.target.value;
                setAbout('bioParagraphs', next);
              }}
            />
            <button
              type="button"
              className="btn btn--ghost"
              onClick={() =>
                setAbout(
                  'bioParagraphs',
                  about.bioParagraphs.filter((_, i) => i !== idx)
                )
              }
            >
              移除
            </button>
          </div>
        ))}

        <div className="grid-2" style={{ marginTop: 14 }}>
          <div className="field">
            <label className="field__label">左侧 Colophon 标题</label>
            <input
              className="input"
              value={about.notesTitle}
              onChange={(e) => setAbout('notesTitle', e.target.value)}
            />
          </div>
          <div className="field">
            <label className="field__label">左侧 Colophon 说明</label>
            <textarea
              className="textarea"
              rows={2}
              value={about.notesBody}
              onChange={(e) => setAbout('notesBody', e.target.value)}
            />
          </div>
        </div>
      </section>

      <section className="card-section">
        <div className="field__label-row">
          <h3>社交媒体账号</h3>
          <button
            type="button"
            className="btn btn--secondary"
            onClick={() =>
              setAbout('socials', [...about.socials, { label: '', handle: '', url: 'https://' }])
            }
          >
            + 添加社交账号
          </button>
        </div>
        {about.socials.map((item, idx) => (
          <div key={idx} className="repeat-row repeat-row--3">
            <input
              className="input"
              placeholder="平台名（如 GitHub）"
              value={item.label}
              onChange={(e) => updateSocial(idx, { label: e.target.value })}
            />
            <input
              className="input"
              placeholder="账号名（如 @kuss）"
              value={item.handle}
              onChange={(e) => updateSocial(idx, { handle: e.target.value })}
            />
            <input
              className="input"
              placeholder="https://..."
              value={item.url}
              onChange={(e) => updateSocial(idx, { url: e.target.value })}
            />
            <button
              type="button"
              className="btn btn--ghost"
              onClick={() => setAbout('socials', about.socials.filter((_, i) => i !== idx))}
            >
              移除
            </button>
          </div>
        ))}
      </section>

      <section className="card-section">
        <h3>联系方式与页脚</h3>
        <div className="grid-3">
          <div className="field">
            <label className="field__label">联系板块标题</label>
            <input
              className="input"
              value={about.contactTitle}
              onChange={(e) => setAbout('contactTitle', e.target.value)}
            />
          </div>
          <div className="field">
            <label className="field__label">联系邮箱</label>
            <input
              className="input"
              value={about.contactEmail}
              onChange={(e) => setAbout('contactEmail', e.target.value)}
            />
          </div>
          <div className="field">
            <label className="field__label">页脚版权文字</label>
            <input
              className="input"
              value={about.footerNote}
              onChange={(e) => setAbout('footerNote', e.target.value)}
            />
          </div>
        </div>
        <div className="field">
          <label className="field__label">联系备注说明</label>
          <input
            className="input"
            value={about.contactNote}
            onChange={(e) => setAbout('contactNote', e.target.value)}
          />
        </div>
      </section>
    </div>
  );
}
