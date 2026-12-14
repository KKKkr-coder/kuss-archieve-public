import { useRef, useState } from 'react';
import {
  applyPreset,
  computeLayoutGrid,
  createEmptyCell,
  LAYOUT_PRESETS,
  subFigureLabel,
  type LayoutAspect,
  type LayoutCellItem,
  type LayoutCellKind,
  type LayoutConfig,
  type LayoutFit,
  type LayoutPreset,
} from '../lib/layoutTypes';
import { adminApi, type MediaItem } from './adminApi';

const MIME_CELL_INDEX = 'application/x-kuss-cell-index';
const MIME_MEDIA_JSON = 'application/x-kuss-media-json';

type Props = {
  blockId: string;
  config: LayoutConfig;
  onChange: (next: LayoutConfig) => void;
  onMediaUploaded: (item: MediaItem) => void;
  onNotify: (msg: string, isError?: boolean) => void;
};

/** 每种拼版模板的小型示意图 SVG */
function PresetIcon({ id }: { id: LayoutPreset }) {
  switch (id) {
    case 'row-2':
      return (
        <svg viewBox="0 0 36 24" aria-hidden>
          <rect x="1" y="2" width="16" height="20" rx="1.5" />
          <rect x="19" y="2" width="16" height="20" rx="1.5" />
        </svg>
      );
    case 'row-3':
      return (
        <svg viewBox="0 0 36 24" aria-hidden>
          <rect x="1" y="2" width="10" height="20" rx="1.5" />
          <rect x="13" y="2" width="10" height="20" rx="1.5" />
          <rect x="25" y="2" width="10" height="20" rx="1.5" />
        </svg>
      );
    case 'top2-bottom1':
      return (
        <svg viewBox="0 0 36 24" aria-hidden>
          <rect x="1" y="1" width="16" height="10" rx="1.5" />
          <rect x="19" y="1" width="16" height="10" rx="1.5" />
          <rect x="1" y="13" width="34" height="10" rx="1.5" />
        </svg>
      );
    case 'top1-bottom2':
      return (
        <svg viewBox="0 0 36 24" aria-hidden>
          <rect x="1" y="1" width="34" height="10" rx="1.5" />
          <rect x="1" y="13" width="16" height="10" rx="1.5" />
          <rect x="19" y="13" width="16" height="10" rx="1.5" />
        </svg>
      );
    case 'grid-2x2':
      return (
        <svg viewBox="0 0 36 24" aria-hidden>
          <rect x="1" y="1" width="16" height="10" rx="1.5" />
          <rect x="19" y="1" width="16" height="10" rx="1.5" />
          <rect x="1" y="13" width="16" height="10" rx="1.5" />
          <rect x="19" y="13" width="16" height="10" rx="1.5" />
        </svg>
      );
    case 'side3-left-hero-right':
      return (
        <svg viewBox="0 0 36 24" aria-hidden>
          <rect x="1" y="1" width="10" height="6" rx="1" />
          <rect x="1" y="9" width="10" height="6" rx="1" />
          <rect x="1" y="17" width="10" height="6" rx="1" />
          <rect x="13" y="1" width="22" height="22" rx="1.5" />
        </svg>
      );
    case 'hero-left-side3-right':
      return (
        <svg viewBox="0 0 36 24" aria-hidden>
          <rect x="1" y="1" width="22" height="22" rx="1.5" />
          <rect x="25" y="1" width="10" height="6" rx="1" />
          <rect x="25" y="9" width="10" height="6" rx="1" />
          <rect x="25" y="17" width="10" height="6" rx="1" />
        </svg>
      );
    case 'free-grid':
      return (
        <svg viewBox="0 0 36 24" aria-hidden>
          <rect x="1" y="1" width="14" height="14" rx="1.5" />
          <rect x="17" y="1" width="18" height="6" rx="1.5" />
          <rect x="17" y="9" width="8" height="14" rx="1.5" />
          <rect x="27" y="9" width="8" height="14" rx="1.5" />
          <rect x="1" y="17" width="14" height="6" rx="1.5" />
        </svg>
      );
  }
}

function inferKindFromUrl(url: string): LayoutCellKind {
  if (
    /(?:youtube\.com\/(?:watch\?v=|embed\/|shorts\/)|youtu\.be\/|bilibili\.com\/video\/BV)/i.test(
      url
    ) ||
    /\.(mp4|webm|mov|m4v)(\?.*)?$/i.test(url)
  ) {
    return 'video';
  }
  return 'image';
}

function renderCellVideoPreview(url: string) {
  const u = url.trim();
  const yt = u.match(
    /(?:youtube\.com\/(?:watch\?v=|embed\/|shorts\/)|youtu\.be\/)([A-Za-z0-9_-]{11})/i
  );
  if (yt) {
    return (
      <iframe
        className="lay-cell__iframe"
        src={`https://www.youtube-nocookie.com/embed/${yt[1]}`}
        title="YouTube preview"
        allowFullScreen
      />
    );
  }
  const bv = u.match(/bilibili\.com\/video\/(BV[A-Za-z0-9]+)/i);
  if (bv) {
    return (
      <iframe
        className="lay-cell__iframe"
        src={`https://player.bilibili.com/player.html?bvid=${bv[1]}&high_quality=1&danmaku=0`}
        title="Bilibili preview"
        allowFullScreen
      />
    );
  }
  return <video className="lay-cell__video" src={u} controls playsInline preload="metadata" />;
}

/**
 * 可视化多图/视频自由拼版编辑器：
 * - 8 种论文/研报/新闻/杂志常用模板一键切换；
 * - 选完模板后支持自由调节左右比例、总列数、每格跨列/跨行、间距、图片适配、高宽比与论文 (a)(b)(c) 子图编号；
 * - 每个子格支持直接拖入本地图片/视频、浏览器链接、R2 媒体库文件，以及格子之间互相拖拽换位！
 */
export default function LayoutBlockEditor({
  blockId,
  config,
  onChange,
  onMediaUploaded,
  onNotify,
}: Props) {
  const [dragOverCell, setDragOverCell] = useState<number | null>(null);
  const [uploadingCell, setUploadingCell] = useState<number | null>(null);
  const cellFileRef = useRef<HTMLInputElement>(null);
  const batchFileRef = useRef<HTMLInputElement>(null);
  const pendingUploadIdx = useRef<number>(0);

  const { containerStyle, itemStyles } = computeLayoutGrid(config);
  const isSideHero =
    config.preset === 'side3-left-hero-right' || config.preset === 'hero-left-side3-right';
  const showRatioSlider = isSideHero || config.preset === 'row-2';
  const showSpanControls = !isSideHero;

  const updateItem = (idx: number, patch: Partial<LayoutCellItem>) => {
    const items = config.items.map((it, i) => (i === idx ? { ...it, ...patch } : it));
    onChange({ ...config, items });
  };

  const removeItem = (idx: number) => {
    if (config.items.length <= 1) return;
    onChange({ ...config, items: config.items.filter((_, i) => i !== idx) });
  };

  const swapOrMoveCell = (fromIdx: number, toIdx: number) => {
    if (fromIdx === toIdx || fromIdx < 0 || toIdx < 0) return;
    const items = [...config.items];
    // 互换内容（保留模板格位的 colSpan / rowSpan，让参考图和大图互换更直觉！）
    const a = items[fromIdx];
    const b = items[toIdx];
    items[fromIdx] = {
      ...b,
      colSpan: a.colSpan,
      rowSpan: a.rowSpan,
    };
    items[toIdx] = {
      ...a,
      colSpan: b.colSpan,
      rowSpan: b.rowSpan,
    };
    onChange({ ...config, items });
  };

  /** 上传多个文件并从指定格子开始依次填入（空位不够自动追加新格） */
  const uploadFilesIntoCells = async (files: File[], startIdx: number) => {
    const valid = files.filter(
      (f) => f.type.startsWith('image/') || f.type.startsWith('video/')
    );
    if (valid.length === 0) {
      onNotify('拼版格子仅支持图片或 MP4/WebM/MOV 视频', true);
      return;
    }

    setUploadingCell(startIdx);
    try {
      const uploaded: Array<{ kind: LayoutCellKind; url: string; caption: string }> = [];
      for (const file of valid) {
        const res = await adminApi.uploadMedia(file);
        onMediaUploaded(res.item);
        uploaded.push({
          kind: file.type.startsWith('video/') ? 'video' : 'image',
          url: res.item.url,
          caption: file.name.replace(/\.[^.]+$/, ''),
        });
      }

      const nextItems = [...config.items];
      let cursor = startIdx;
      for (const item of uploaded) {
        if (cursor < nextItems.length) {
          nextItems[cursor] = {
            ...nextItems[cursor],
            kind: item.kind,
            url: item.url,
            caption: nextItems[cursor].caption || item.caption,
          };
        } else {
          nextItems.push({
            ...createEmptyCell(1, 1),
            kind: item.kind,
            url: item.url,
            caption: item.caption,
          });
        }
        cursor++;
      }
      onChange({ ...config, items: nextItems });
      onNotify(`已填入 ${uploaded.length} 个媒体到拼版中`);
    } catch (err) {
      onNotify(err instanceof Error ? err.message : '上传失败', true);
    } finally {
      setUploadingCell(null);
    }
  };

  const handleCellDrop = async (e: React.DragEvent, cellIdx: number) => {
    e.preventDefault();
    e.stopPropagation();
    setDragOverCell(null);

    const dt = e.dataTransfer;
    const internalCell = dt.getData(MIME_CELL_INDEX);
    if (internalCell) {
      try {
        const parsed = JSON.parse(internalCell) as { blockId: string; index: number };
        if (parsed.blockId === blockId) {
          swapOrMoveCell(parsed.index, cellIdx);
          return;
        }
      } catch {
        // 忽略无效 payload
      }
    }

    const mediaJson = dt.getData(MIME_MEDIA_JSON);
    if (mediaJson) {
      try {
        const item = JSON.parse(mediaJson) as MediaItem;
        const kind: LayoutCellKind = item.contentType.startsWith('video/') ? 'video' : 'image';
        const name = (item.key.split('/').pop() ?? '').replace(/\.[^.]+$/, '');
        updateItem(cellIdx, {
          kind,
          url: item.url,
          caption: config.items[cellIdx]?.caption || name,
        });
        return;
      } catch {
        // 忽略
      }
    }

    if (dt.files && dt.files.length > 0) {
      await uploadFilesIntoCells(Array.from(dt.files), cellIdx);
      return;
    }

    const uri = (dt.getData('text/uri-list') || dt.getData('text/plain') || '')
      .split('\n')
      .map((l) => l.trim())
      .find((l) => l && !l.startsWith('#') && /^https?:\/\/|^\/media\//i.test(l));

    if (uri) {
      updateItem(cellIdx, {
        kind: inferKindFromUrl(uri),
        url: uri,
      });
    }
  };

  return (
    <div className="lay-editor">
      <input
        ref={cellFileRef}
        type="file"
        multiple
        accept="image/jpeg,image/png,image/webp,image/gif,image/avif,video/mp4,video/webm,video/quicktime"
        style={{ display: 'none' }}
        onChange={(e) => {
          uploadFilesIntoCells(Array.from(e.target.files ?? []), pendingUploadIdx.current);
          e.target.value = '';
        }}
      />
      <input
        ref={batchFileRef}
        type="file"
        multiple
        accept="image/jpeg,image/png,image/webp,image/gif,image/avif,video/mp4,video/webm,video/quicktime"
        style={{ display: 'none' }}
        onChange={(e) => {
          const firstEmpty = config.items.findIndex((it) => it.kind !== 'note' && !it.url);
          uploadFilesIntoCells(
            Array.from(e.target.files ?? []),
            firstEmpty !== -1 ? firstEmpty : 0
          );
          e.target.value = '';
        }}
      />

      {/* 1. 排布模板选择器（带实时微型版式图） */}
      <div className="lay-presets" role="group" aria-label="选择拼版模板">
        {LAYOUT_PRESETS.map((p) => (
          <button
            key={p.id}
            type="button"
            className={`lay-preset-btn ${config.preset === p.id ? 'is-active' : ''}`}
            onClick={() => onChange(applyPreset(p.id, config))}
            title={p.shortDesc}
          >
            <PresetIcon id={p.id} />
            <span>{p.name}</span>
          </button>
        ))}
      </div>

      {/* 2. 模板自定义微调条（选完模板后可自由调节所有参数） */}
      <div className="lay-controls">
        {showRatioSlider && (
          <label className="lay-ctrl">
            <span>
              {config.preset === 'row-2'
                ? `左栏比例 ${config.sideRatio}%`
                : `参考小图栏 ${config.sideRatio}%`}
            </span>
            <input
              type="range"
              min={20}
              max={65}
              step={2}
              value={config.sideRatio}
              onChange={(e) => onChange({ ...config, sideRatio: Number(e.target.value) })}
            />
          </label>
        )}

        {config.preset === 'free-grid' && (
          <label className="lay-ctrl">
            <span>总列数</span>
            <select
              className="select select--sm"
              value={config.cols}
              onChange={(e) => onChange({ ...config, cols: Number(e.target.value) })}
            >
              {[1, 2, 3, 4, 5, 6].map((c) => (
                <option key={c} value={c}>
                  {c} 列
                </option>
              ))}
            </select>
          </label>
        )}

        <label className="lay-ctrl">
          <span>间距 {config.gap}px</span>
          <input
            type="range"
            min={4}
            max={24}
            step={2}
            value={config.gap}
            onChange={(e) => onChange({ ...config, gap: Number(e.target.value) })}
          />
        </label>

        <label className="lay-ctrl">
          <span>图像适配</span>
          <select
            className="select select--sm"
            value={config.fit}
            onChange={(e) => onChange({ ...config, fit: e.target.value as LayoutFit })}
          >
            <option value="cover">铺满齐整 (cover)</option>
            <option value="contain">原图完整不裁切 (contain)</option>
          </select>
        </label>

        {!isSideHero && (
          <label className="lay-ctrl">
            <span>格子比例</span>
            <select
              className="select select--sm"
              value={config.aspect}
              onChange={(e) => onChange({ ...config, aspect: e.target.value as LayoutAspect })}
            >
              <option value="auto">自然高度</option>
              <option value="4/3">4:3 学术/新闻</option>
              <option value="16/9">16:9 宽屏视频</option>
              <option value="1/1">1:1 方图</option>
              <option value="3/4">3:4 竖版杂志</option>
            </select>
          </label>
        )}

        <label className="lay-ctrl lay-ctrl--check">
          <input
            type="checkbox"
            checked={config.subLabels}
            onChange={(e) => onChange({ ...config, subLabels: e.target.checked })}
          />
          <span>子图编号 (a)(b)(c)</span>
        </label>

        <div className="lay-ctrl-actions">
          <button
            type="button"
            className="tb-btn"
            onClick={() => batchFileRef.current?.click()}
          >
            批量导入多图/视频
          </button>
          <button
            type="button"
            className="tb-btn"
            onClick={() =>
              onChange({ ...config, items: [...config.items, createEmptyCell(1, 1)] })
            }
          >
            + 加一格
          </button>
        </div>
      </div>

      {/* 3. 所见即所得实时网格画布（每个格子均可直接拖入文件/链接，且可互相拖拽换位） */}
      <div
        className={`lay-canvas fit-${config.fit} ${isSideHero ? 'is-side-hero' : ''}`}
        style={containerStyle}
      >
        {config.items.map((item, idx) => {
          const isOver = dragOverCell === idx;
          const isUploading = uploadingCell === idx;
          const sub = config.subLabels ? subFigureLabel(idx) : `#${idx + 1}`;
          const maxSpan =
            config.preset === 'free-grid'
              ? config.cols
              : config.preset === 'row-3'
                ? 3
                : 2;

          return (
            <div
              key={item.id}
              className={`lay-cell ${isOver ? 'is-drag-over' : ''}`}
              style={itemStyles[idx]}
              onDragOver={(e) => {
                e.preventDefault();
                e.stopPropagation();
                setDragOverCell(idx);
              }}
              onDragLeave={(e) => {
                if (!e.currentTarget.contains(e.relatedTarget as Node | null)) {
                  setDragOverCell((curr) => (curr === idx ? null : curr));
                }
              }}
              onDrop={(e) => handleCellDrop(e, idx)}
            >
              <div
                className="lay-cell__bar"
                draggable
                onDragStart={(e) => {
                  e.stopPropagation();
                  e.dataTransfer.setData(
                    MIME_CELL_INDEX,
                    JSON.stringify({ blockId, index: idx })
                  );
                  e.dataTransfer.effectAllowed = 'move';
                }}
                title="按住拖到另一格即可互换位置"
              >
                <span className="lay-cell__drag">⋮⋮ {sub}</span>
                <div className="lay-cell__tools">
                  <select
                    className="lay-mini-select"
                    value={item.kind}
                    onChange={(e) =>
                      updateItem(idx, { kind: e.target.value as LayoutCellKind })
                    }
                    title="切换该格类型"
                  >
                    <option value="image">图片</option>
                    <option value="video">视频</option>
                    <option value="note">文字卡</option>
                  </select>

                  {showSpanControls && (
                    <>
                      <select
                        className="lay-mini-select"
                        value={Math.min(item.colSpan, maxSpan)}
                        onChange={(e) => updateItem(idx, { colSpan: Number(e.target.value) })}
                        title="横向跨列数"
                      >
                        {Array.from({ length: maxSpan }, (_, k) => k + 1).map((n) => (
                          <option key={n} value={n}>
                            宽{n}
                          </option>
                        ))}
                      </select>
                      <select
                        className="lay-mini-select"
                        value={item.rowSpan}
                        onChange={(e) => updateItem(idx, { rowSpan: Number(e.target.value) })}
                        title="纵向跨行数"
                      >
                        {[1, 2, 3].map((n) => (
                          <option key={n} value={n}>
                            高{n}
                          </option>
                        ))}
                      </select>
                    </>
                  )}

                  {item.kind !== 'note' && (
                    <button
                      type="button"
                      className="lay-mini-btn"
                      onClick={() => {
                        pendingUploadIdx.current = idx;
                        cellFileRef.current?.click();
                      }}
                      title="上传图片/视频到这一格"
                    >
                      上传
                    </button>
                  )}

                  {config.items.length > 1 && (
                    <button
                      type="button"
                      className="blk-mini-btn is-del"
                      onClick={() => removeItem(idx)}
                      title="移除此格"
                    >
                      ×
                    </button>
                  )}
                </div>
              </div>

              <div className="lay-cell__body">
                {item.kind === 'note' ? (
                  <textarea
                    className="lay-cell__note-input"
                    rows={4}
                    value={item.text ?? ''}
                    onChange={(e) => updateItem(idx, { text: e.target.value })}
                    placeholder="输入对照说明、研报要点或数据注记（支持 **加粗** 与 $公式$）"
                  />
                ) : (
                  <>
                    <div
                      className="lay-cell__stage"
                      style={
                        !isSideHero && config.aspect !== 'auto'
                          ? { aspectRatio: config.aspect }
                          : undefined
                      }
                    >
                      {isUploading ? (
                        <div className="lay-cell__empty">正在上传到 R2…</div>
                      ) : item.url ? (
                        item.kind === 'video' ? (
                          renderCellVideoPreview(item.url)
                        ) : (
                          <img src={item.url} alt={item.caption} draggable={false} />
                        )
                      ) : (
                        <button
                          type="button"
                          className="lay-cell__empty-btn"
                          onClick={() => {
                            pendingUploadIdx.current = idx;
                            cellFileRef.current?.click();
                          }}
                        >
                          拖入{item.kind === 'video' ? '视频/链接' : '图片'}到此处
                          <span>或点击上传</span>
                        </button>
                      )}
                    </div>
                    <input
                      className="lay-cell__input"
                      value={item.caption}
                      onChange={(e) => updateItem(idx, { caption: e.target.value })}
                      placeholder="子图小标题（可选）"
                    />
                    <input
                      className="lay-cell__input lay-cell__input--url"
                      value={item.url}
                      onChange={(e) => updateItem(idx, { url: e.target.value })}
                      placeholder={
                        item.kind === 'video'
                          ? '/media/...mp4 或 B站/YouTube 链接'
                          : '/media/... 或图片链接'
                      }
                    />
                  </>
                )}
              </div>
            </div>
          );
        })}
      </div>

      {/* 4. 整组拼版底部总图注 */}
      <div className="lay-footer">
        <input
          className="input"
          value={config.caption}
          onChange={(e) => onChange({ ...config, caption: e.target.value })}
          placeholder="整组拼版的总图注（可选，前台渲染为 Fig. N — 总图注）"
        />
      </div>
    </div>
  );
}
