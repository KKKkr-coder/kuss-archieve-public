import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import type { PostItem, SectionItem, SiteSettings } from '../lib/types';
import { adminApi, type MediaItem } from './adminApi';
import PostsTab from './PostsTab';
import SectionsTab from './SectionsTab';
import AppearanceTab from './AppearanceTab';
import AboutTab from './AboutTab';
import MediaTab from './MediaTab';

type TabKey = 'posts' | 'sections' | 'appearance' | 'about' | 'media';

const TABS: Array<{ key: TabKey; label: string }> = [
  { key: 'posts', label: '文章管理' },
  { key: 'sections', label: '杂志栏目' },
  { key: 'appearance', label: '主界面与背景' },
  { key: 'about', label: '关于页' },
  { key: 'media', label: 'R2 媒体库' },
];

export default function AdminApp() {
  const [tab, setTab] = useState<TabKey>('posts');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [adminEmail, setAdminEmail] = useState('');
  const [settings, setSettings] = useState<SiteSettings | null>(null);
  const [savedSettingsSnap, setSavedSettingsSnap] = useState<string>('');
  const [postsDirty, setPostsDirty] = useState(false);
  const [sections, setSections] = useState<SectionItem[]>([]);
  const [posts, setPosts] = useState<PostItem[]>([]);
  const [media, setMedia] = useState<MediaItem[]>([]);
  const [savingSettings, setSavingSettings] = useState(false);
  const [toast, setToast] = useState<{ msg: string; isError: boolean } | null>(null);

  const notify = useCallback((msg: string, isError = false) => {
    setToast({ msg, isError });
    window.setTimeout(() => {
      setToast((curr) => (curr?.msg === msg ? null : curr));
    }, 3200);
  }, []);

  const isSettingsDirty = useMemo(
    () => Boolean(settings && savedSettingsSnap && JSON.stringify(settings) !== savedSettingsSnap),
    [settings, savedSettingsSnap]
  );

  const isSettingsDirtyRef = useRef(isSettingsDirty);
  isSettingsDirtyRef.current = isSettingsDirty;

  const refresh = useCallback(async () => {
    try {
      const data = await adminApi.bootstrap();
      setAdminEmail(data.adminEmail);
      // 若站点设置当前有未保存修改，避免保存文章后的刷新覆盖本地编辑内容
      if (!isSettingsDirtyRef.current) {
        setSettings(data.settings);
      }
      setSavedSettingsSnap(JSON.stringify(data.settings));
      setSections(data.sections);
      setPosts(data.posts);
      setMedia(data.media);
      setError(null);
    } catch (err) {
      setError(err instanceof Error ? err.message : '无法加载管理后台数据');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    refresh();
  }, [refresh]);

  const hasUnsavedChanges = postsDirty || isSettingsDirty;

  useEffect(() => {
    if (!hasUnsavedChanges) return;
    const onBeforeUnload = (e: BeforeUnloadEvent) => {
      e.preventDefault();
      e.returnValue = '';
    };
    window.addEventListener('beforeunload', onBeforeUnload);
    return () => window.removeEventListener('beforeunload', onBeforeUnload);
  }, [hasUnsavedChanges]);

  const handleSaveSettings = useCallback(async () => {
    if (!settings || savingSettings) return;
    setSavingSettings(true);
    try {
      await adminApi.saveSettings(settings);
      setSavedSettingsSnap(JSON.stringify(settings));
      notify('站点设置已保存并同步至线上');
    } catch (err) {
      notify(err instanceof Error ? err.message : '保存失败', true);
    } finally {
      setSavingSettings(false);
    }
  }, [settings, savingSettings, notify]);

  const saveSettingsRef = useRef(handleSaveSettings);
  saveSettingsRef.current = handleSaveSettings;

  useEffect(() => {
    if (tab !== 'appearance' && tab !== 'about') return;
    const onKeyDown = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && !e.altKey && e.key.toLowerCase() === 's') {
        e.preventDefault();
        void saveSettingsRef.current();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [tab]);

  const handleMediaUploaded = (item: MediaItem) => {
    setMedia((prev) => [item, ...prev]);
    notify('图片已上传至 R2');
  };

  if (loading) {
    return <div className="admin-loading">正在验证身份并加载档案馆后台…</div>;
  }

  if (error || !settings) {
    return (
      <div className="admin-loading">
        <h2>后台访问受限</h2>
        <p>{error ?? '站点尚未初始化'}</p>
        <a className="btn btn--secondary" href="/">
          返回前台首页
        </a>
      </div>
    );
  }

  return (
    <div className="admin-shell">
      <header className="admin-topbar">
        <div className="admin-topbar__brand">
          <strong>{settings.siteName}</strong>
          <span className="admin-topbar__pill">ADMIN</span>
        </div>

        <nav className="admin-tabs" aria-label="Admin tabs">
          {TABS.map((t) => {
            const tabDirty =
              (t.key === 'posts' && postsDirty) ||
              ((t.key === 'appearance' || t.key === 'about') && isSettingsDirty);
            return (
              <button
                key={t.key}
                type="button"
                className={`admin-tab ${tab === t.key ? 'is-active' : ''}`}
                onClick={() => setTab(t.key)}
              >
                {t.label}
                {tabDirty && <span className="admin-tab__dot" aria-label="有未保存更改" />}
              </button>
            );
          })}
        </nav>

        <div className="admin-topbar__right">
          <span className="admin-topbar__email" title="Cloudflare Access 已验证账号">
            {adminEmail}
          </span>
          <a className="btn btn--ghost" href="/" target="_blank" rel="noreferrer">
            查看前台 ↗
          </a>
        </div>
      </header>

      <main className="admin-content">
        {tab === 'posts' && (
          <PostsTab
            posts={posts}
            sections={sections}
            media={media}
            onRefresh={refresh}
            onMediaUploaded={handleMediaUploaded}
            onNotify={notify}
            onDirtyChange={setPostsDirty}
          />
        )}

        {tab === 'sections' && (
          <SectionsTab
            sections={sections}
            brandLabel={settings.coverBrandLabel}
            media={media}
            onRefresh={refresh}
            onMediaUploaded={handleMediaUploaded}
            onNotify={notify}
          />
        )}

        {tab === 'appearance' && (
          <AppearanceTab
            settings={settings}
            media={media}
            saving={savingSettings}
            onChange={setSettings}
            onSave={handleSaveSettings}
            onMediaUploaded={handleMediaUploaded}
            onNotify={notify}
          />
        )}

        {tab === 'about' && (
          <AboutTab
            settings={settings}
            media={media}
            saving={savingSettings}
            onChange={setSettings}
            onSave={handleSaveSettings}
            onMediaUploaded={handleMediaUploaded}
            onNotify={notify}
          />
        )}

        {tab === 'media' && <MediaTab media={media} onRefresh={refresh} onNotify={notify} />}
      </main>

      {toast && (
        <div className={`admin-toast ${toast.isError ? 'is-error' : ''}`} role="status">
          {toast.msg}
        </div>
      )}
    </div>
  );
}
