import type { SiteSettings } from '../lib/types';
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

/** 站点视觉、主界面背景与全站文案编辑 */
export default function AppearanceTab({
  settings,
  media,
  saving,
  onChange,
  onSave,
  onMediaUploaded,
  onNotify,
}: Props) {
  const setTheme = <K extends keyof SiteSettings['theme']>(
    key: K,
    val: SiteSettings['theme'][K]
  ) => onChange({ ...settings, theme: { ...settings.theme, [key]: val } });

  const setUi = <K extends keyof SiteSettings['ui']>(key: K, val: SiteSettings['ui'][K]) =>
    onChange({ ...settings, ui: { ...settings.ui, [key]: val } });

  return (
    <div className="single-pane">
      <div className="editor-bar">
        <div>
          <h2>主界面视觉、背景与全站文字</h2>
          <p className="editor-bar__desc">
            修改背景图片、墙面与层板配色、标题副标题、导航与全站按钮文字，保存后前台实时生效。
          </p>
        </div>
        <button type="button" className="btn btn--primary" disabled={saving} onClick={onSave}>
          {saving ? '保存中…' : '保存全部设置'}
        </button>
      </div>

      <section className="card-section">
        <h3>1. 站点标题与顶部导航</h3>
        <div className="grid-3">
          <div className="field">
            <label className="field__label">浏览器标题（Site Name）</label>
            <input
              className="input"
              value={settings.siteName}
              onChange={(e) => onChange({ ...settings, siteName: e.target.value })}
            />
          </div>
          <div className="field">
            <label className="field__label">杂志眉标（Cover Brand）</label>
            <input
              className="input"
              value={settings.coverBrandLabel}
              onChange={(e) => onChange({ ...settings, coverBrandLabel: e.target.value })}
            />
          </div>
          <div className="field">
            <label className="field__label">SEO 站点简介</label>
            <input
              className="input"
              value={settings.siteDescription}
              onChange={(e) => onChange({ ...settings, siteDescription: e.target.value })}
            />
          </div>
        </div>

        <div className="grid-2">
          <div className="field">
            <label className="field__label">首页左下大标题（第 1 行 / 第 2 行）</label>
            <div className="grid-2">
              <input
                className="input"
                value={settings.heroTitle[0]}
                onChange={(e) =>
                  onChange({ ...settings, heroTitle: [e.target.value, settings.heroTitle[1]] })
                }
              />
              <input
                className="input"
                value={settings.heroTitle[1]}
                onChange={(e) =>
                  onChange({ ...settings, heroTitle: [settings.heroTitle[0], e.target.value] })
                }
              />
            </div>
          </div>

          <div className="field">
            <label className="field__label">首页副标题（第 1 行 / 第 2 行）</label>
            <div className="grid-2">
              <input
                className="input"
                value={settings.heroTagline[0]}
                onChange={(e) =>
                  onChange({ ...settings, heroTagline: [e.target.value, settings.heroTagline[1]] })
                }
              />
              <input
                className="input"
                value={settings.heroTagline[1]}
                onChange={(e) =>
                  onChange({ ...settings, heroTagline: [settings.heroTagline[0], e.target.value] })
                }
              />
            </div>
          </div>
        </div>

        <div className="grid-3">
          <div className="field">
            <label className="field__label">导航栏第 1 项</label>
            <input
              className="input"
              value={settings.nav.all}
              onChange={(e) =>
                onChange({ ...settings, nav: { ...settings.nav, all: e.target.value } })
              }
            />
          </div>
          <div className="field">
            <label className="field__label">导航栏第 2 项</label>
            <input
              className="input"
              value={settings.nav.index}
              onChange={(e) =>
                onChange({ ...settings, nav: { ...settings.nav, index: e.target.value } })
              }
            />
          </div>
          <div className="field">
            <label className="field__label">导航栏第 3 项</label>
            <input
              className="input"
              value={settings.nav.about}
              onChange={(e) =>
                onChange({ ...settings, nav: { ...settings.nav, about: e.target.value } })
              }
            />
          </div>
        </div>
      </section>

      <section className="card-section">
        <h3>2. 主界面背景与实体质感</h3>
        <ImageField
          label="主界面背景图片（可上传纸张/墙面/摄影背景图到 R2，留空则使用纯暖奶油墙面）"
          value={settings.theme.backgroundImageUrl ?? ''}
          media={media}
          onChange={(url) => setTheme('backgroundImageUrl', url)}
          onMediaUploaded={onMediaUploaded}
          onError={(msg) => onNotify(msg, true)}
        />

        <div className="grid-3">
          <div className="field">
            <label className="field__label">
              背景图透明度（{Math.round(settings.theme.backgroundImageOpacity * 100)}%）
            </label>
            <input
              type="range"
              min="0"
              max="1"
              step="0.05"
              value={settings.theme.backgroundImageOpacity}
              onChange={(e) => setTheme('backgroundImageOpacity', Number(e.target.value))}
            />
          </div>
          <div className="field">
            <label className="field__label">
              纸面颗粒强度（{Math.round(settings.theme.grainOpacity * 100)}%）
            </label>
            <input
              type="range"
              min="0"
              max="1"
              step="0.05"
              value={settings.theme.grainOpacity}
              onChange={(e) => setTheme('grainOpacity', Number(e.target.value))}
            />
          </div>
          <div className="field">
            <label className="field__label">
              柔光照明强度（{Math.round(settings.theme.lightSpotOpacity * 100)}%）
            </label>
            <input
              type="range"
              min="0"
              max="1"
              step="0.05"
              value={settings.theme.lightSpotOpacity}
              onChange={(e) => setTheme('lightSpotOpacity', Number(e.target.value))}
            />
          </div>
        </div>

        <div className="grid-5">
          <div className="field">
            <label className="field__label">墙面主色</label>
            <input
              type="color"
              className="color-input"
              value={settings.theme.wallColor}
              onChange={(e) => setTheme('wallColor', e.target.value)}
            />
          </div>
          <div className="field">
            <label className="field__label">墙面底部渐变色</label>
            <input
              type="color"
              className="color-input"
              value={settings.theme.wallDeepColor}
              onChange={(e) => setTheme('wallDeepColor', e.target.value)}
            />
          </div>
          <div className="field">
            <label className="field__label">层板主色</label>
            <input
              type="color"
              className="color-input"
              value={settings.theme.shelfColor}
              onChange={(e) => setTheme('shelfColor', e.target.value)}
            />
          </div>
          <div className="field">
            <label className="field__label">强调色（钴蓝）</label>
            <input
              type="color"
              className="color-input"
              value={settings.theme.accentColor}
              onChange={(e) => setTheme('accentColor', e.target.value)}
            />
          </div>
          <div className="field">
            <label className="field__label">主文字色</label>
            <input
              type="color"
              className="color-input"
              value={settings.theme.inkColor}
              onChange={(e) => setTheme('inkColor', e.target.value)}
            />
          </div>
        </div>

        <div className="field field--checkbox">
          <label>
            <input
              type="checkbox"
              checked={settings.theme.showDecorLeaf}
              onChange={(e) => setTheme('showDecorLeaf', e.target.checked)}
            />
            显示右上角前景虚化装饰叶片（龟背竹）
          </label>
        </div>

        {settings.theme.showDecorLeaf && (
          <ImageField
            label="替换前景装饰图片（可选；留空使用内置龟背竹叶片）"
            value={settings.theme.decorLeafImageUrl ?? ''}
            media={media}
            onChange={(url) => setTheme('decorLeafImageUrl', url)}
            onMediaUploaded={onMediaUploaded}
            onError={(msg) => onNotify(msg, true)}
          />
        )}
      </section>

      <section className="card-section">
        <h3>3. 界面模块文案（Index、杂志展台、阅读器）</h3>
        <div className="grid-3">
          <div className="field">
            <label className="field__label">Index 页标题</label>
            <input
              className="input"
              value={settings.ui.indexTitle}
              onChange={(e) => setUi('indexTitle', e.target.value)}
            />
          </div>
          <div className="field">
            <label className="field__label">Index 页副标题</label>
            <input
              className="input"
              value={settings.ui.indexSubtitle}
              onChange={(e) => setUi('indexSubtitle', e.target.value)}
            />
          </div>
          <div className="field">
            <label className="field__label">搜索框占位提示</label>
            <input
              className="input"
              value={settings.ui.searchPlaceholder}
              onChange={(e) => setUi('searchPlaceholder', e.target.value)}
            />
          </div>
        </div>

        <div className="grid-3">
          <div className="field">
            <label className="field__label">Index 侧栏标题</label>
            <input
              className="input"
              value={settings.ui.indexSidebarHeading}
              onChange={(e) => setUi('indexSidebarHeading', e.target.value)}
            />
          </div>
          <div className="field">
            <label className="field__label">Index 全部标签名</label>
            <input
              className="input"
              value={settings.ui.indexAllLabel}
              onChange={(e) => setUi('indexAllLabel', e.target.value)}
            />
          </div>
          <div className="field">
            <label className="field__label">无匹配文章提示</label>
            <input
              className="input"
              value={settings.ui.emptyPostsText}
              onChange={(e) => setUi('emptyPostsText', e.target.value)}
            />
          </div>
        </div>

        <div className="grid-3">
          <div className="field">
            <label className="field__label">书架底部滚轮提示</label>
            <input
              className="input"
              value={settings.ui.scrollToIndexHint}
              onChange={(e) => setUi('scrollToIndexHint', e.target.value)}
            />
          </div>
          <div className="field">
            <label className="field__label">Index 底部滚轮提示</label>
            <input
              className="input"
              value={settings.ui.scrollToAboutHint}
              onChange={(e) => setUi('scrollToAboutHint', e.target.value)}
            />
          </div>
          <div className="field">
            <label className="field__label">About 底部返回提示</label>
            <input
              className="input"
              value={settings.ui.scrollToAllHint}
              onChange={(e) => setUi('scrollToAllHint', e.target.value)}
            />
          </div>
        </div>

        <div className="grid-3">
          <div className="field">
            <label className="field__label">展台底部操作提示</label>
            <input
              className="input"
              value={settings.ui.magazineFlipHint}
              onChange={(e) => setUi('magazineFlipHint', e.target.value)}
            />
          </div>
          <div className="field">
            <label className="field__label">封底目录标题</label>
            <input
              className="input"
              value={settings.ui.magazineBackTocTitle}
              onChange={(e) => setUi('magazineBackTocTitle', e.target.value)}
            />
          </div>
          <div className="field">
            <label className="field__label">返回书架按钮文字</label>
            <input
              className="input"
              value={settings.ui.magazineBackToShelfLabel}
              onChange={(e) => setUi('magazineBackToShelfLabel', e.target.value)}
            />
          </div>
        </div>
      </section>
    </div>
  );
}
