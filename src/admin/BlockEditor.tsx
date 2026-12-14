import { useEffect, useRef, useState } from 'react';
import katex from 'katex';
import { adminApi, type MediaItem } from './adminApi';
import { applyPreset } from '../lib/layoutTypes';
import LayoutBlockEditor from './LayoutBlockEditor';
import {
  blockFromDroppedUrl,
  blocksToMarkdown,
  markdownToBlocks,
  newBlockId,
  type CalloutKind,
  type EditorBlock,
} from './blockCodec';

export const MIME_BLOCK_ID = 'application/x-kuss-block-id';
export const MIME_MEDIA_JSON = 'application/x-kuss-media-json';

type Props = {
  postKey: string; // 文章切换时重置内部块列表
  markdown: string;
  onChangeMarkdown: (nextMd: string) => void;
  onMediaUploaded: (item: MediaItem) => void;
  onNotify: (msg: string, isError?: boolean) => void;
};

function renderVideoPreview(url: string) {
  const u = url.trim();
  const yt = u.match(
    /(?:youtube\.com\/(?:watch\?v=|embed\/|shorts\/)|youtu\.be\/)([A-Za-z0-9_-]{11})/i
  );
  if (yt) {
    return (
      <div className="paper-video-frame">
        <iframe
          src={`https://www.youtube-nocookie.com/embed/${yt[1]}`}
          title="YouTube preview"
          allowFullScreen
        />
      </div>
    );
  }
  const bv = u.match(/bilibili\.com\/video\/(BV[A-Za-z0-9]+)/i);
  if (bv) {
    return (
      <div className="paper-video-frame">
        <iframe
          src={`https://player.bilibili.com/player.html?bvid=${bv[1]}&high_quality=1&danmaku=0`}
          title="Bilibili preview"
          allowFullScreen
        />
      </div>
    );
  }
  if (u) {
    return <video className="paper-video-native" src={u} controls playsInline preload="metadata" />;
  }
  return <div className="blk-placeholder">请粘贴视频链接或直接拖入 MP4 / WebM 视频文件</div>;
}

function renderMathHtml(expr: string): string {
  try {
    return katex.renderToString(expr.trim() || '\\text{输入 LaTeX 公式}', {
      displayMode: true,
      throwOnError: false,
      strict: 'ignore',
    });
  } catch {
    return expr;
  }
}

function blockTypeBadge(b: EditorBlock): string {
  switch (b.type) {
    case 'heading':
      return `H${b.level}`;
    case 'paragraph':
      return '段落';
    case 'image':
      return '图片';
    case 'video':
      return '视频';
    case 'layout':
      return '多图/视频拼版';
    case 'link':
      return '链接卡片';
    case 'pdf':
      return 'PDF';
    case 'math':
      return '公式';
    case 'table':
      return '三线表';
    case 'callout':
      return b.kind;
    case 'quote':
      return '引用';
    case 'code':
      return '代码';
    case 'list':
      return b.ordered ? '有序列表' : '无序列表';
    case 'footnote':
      return `脚注 [^${b.fnId}]`;
    case 'divider':
      return '分隔线';
  }
}

/**
 * 可视化拖拽积木编辑器（双向无损同步 Markdown）：
 * - 支持直接从电脑拖入图片/视频/PDF 到任意两块之间，自动上传 R2 并精准插入；
 * - 支持直接从浏览器拖入网页链接、Bilibili/YouTube 链接到任意位置，自动识别为视频或链接卡片；
 * - 支持从左侧/顶部 R2 媒体抽屉直接拖入已有文件；
 * - 支持按住任意块的「⋮⋮」手柄（或媒体卡标题条）自由上下拖拽重新排布位置；
 * - 支持 Ctrl+V 直接粘贴截图上传插入。
 */
export default function BlockEditor({
  postKey,
  markdown,
  onChangeMarkdown,
  onMediaUploaded,
  onNotify,
}: Props) {
  const [blocks, setBlocks] = useState<EditorBlock[]>(() => {
    const parsed = markdownToBlocks(markdown);
    return parsed.length > 0 ? parsed : [{ id: newBlockId(), type: 'paragraph', text: '' }];
  });
  const [draggingId, setDraggingId] = useState<string | null>(null);
  const [dropIndex, setDropIndex] = useState<number | null>(null);
  const [isExternalDrag, setIsExternalDrag] = useState(false);
  const [uploadingCount, setUploadingCount] = useState(0);

  const lastSerializedRef = useRef<string>(markdown);
  const fileImgRef = useRef<HTMLInputElement>(null);
  const fileVideoRef = useRef<HTMLInputElement>(null);
  const filePdfRef = useRef<HTMLInputElement>(null);

  // 切换文章或从源码模式切回时，重新同步积木列表
  useEffect(() => {
    if (markdown === lastSerializedRef.current) return;
    const parsed = markdownToBlocks(markdown);
    lastSerializedRef.current = markdown;
    setBlocks(parsed.length > 0 ? parsed : [{ id: newBlockId(), type: 'paragraph', text: '' }]);
  }, [postKey, markdown]);

  const commit = (next: EditorBlock[]) => {
    const ensured = next.length > 0 ? next : [{ id: newBlockId(), type: 'paragraph', text: '' } satisfies EditorBlock];
    setBlocks(ensured);
    const md = blocksToMarkdown(ensured);
    lastSerializedRef.current = md;
    onChangeMarkdown(md);
  };

  const updateBlock = (id: string, updater: (b: EditorBlock) => EditorBlock) => {
    commit(blocks.map((b) => (b.id === id ? updater(b) : b)));
  };

  const removeBlock = (id: string) => {
    commit(blocks.filter((b) => b.id !== id));
  };

  const moveBlockByDelta = (index: number, delta: -1 | 1) => {
    const target = index + delta;
    if (target < 0 || target >= blocks.length) return;
    const copy = [...blocks];
    const [item] = copy.splice(index, 1);
    copy.splice(target, 0, item);
    commit(copy);
  };

  const insertBlocksAt = (index: number, newItems: EditorBlock[]) => {
    if (newItems.length === 0) return;
    const clamped = Math.max(0, Math.min(blocks.length, index));
    // 如果当前唯一块是空段落，替换掉避免留空
    if (
      blocks.length === 1 &&
      blocks[0].type === 'paragraph' &&
      blocks[0].text.trim() === ''
    ) {
      commit(newItems);
      return;
    }
    const copy = [...blocks];
    copy.splice(clamped, 0, ...newItems);
    commit(copy);
  };

  /** 上传多个本地文件到 R2 并插入指定位置 */
  const uploadAndInsertFiles = async (files: File[], index: number) => {
    if (files.length === 0) return;
    setUploadingCount((c) => c + files.length);
    const created: EditorBlock[] = [];
    try {
      for (const file of files) {
        const res = await adminApi.uploadMedia(file);
        onMediaUploaded(res.item);
        const cleanName = file.name.replace(/\.[^.]+$/, '');
        if (file.type.startsWith('video/')) {
          created.push({
            id: newBlockId(),
            type: 'video',
            url: res.item.url,
            caption: cleanName,
          });
        } else if (file.type === 'application/pdf') {
          created.push({
            id: newBlockId(),
            type: 'pdf',
            url: res.item.url,
            title: cleanName,
          });
        } else {
          created.push({
            id: newBlockId(),
            type: 'image',
            url: res.item.url,
            caption: cleanName,
            width: 100,
          });
        }
      }
      if (created.length > 0) {
        insertBlocksAt(index, created);
        onNotify(`已导入 ${created.length} 个媒体块，可随时拖拽调整位置`);
      }
    } catch (err) {
      onNotify(err instanceof Error ? err.message : '拖入上传失败', true);
    } finally {
      setUploadingCount((c) => Math.max(0, c - files.length));
    }
  };

  /** 处理任意位置（块间 / 画布末尾）的 Drop 事件 */
  const handleDropAt = async (e: React.DragEvent, targetIndex: number) => {
    e.preventDefault();
    e.stopPropagation();

    const dt = e.dataTransfer;
    const draggedBlockId = dt.getData(MIME_BLOCK_ID) || draggingId;
    const mediaJson = dt.getData(MIME_MEDIA_JSON);

    setDropIndex(null);
    setDraggingId(null);
    setIsExternalDrag(false);

    // 1. 内部积木块重新排序
    if (draggedBlockId) {
      const fromIdx = blocks.findIndex((b) => b.id === draggedBlockId);
      if (fromIdx === -1) return;
      let toIdx = targetIndex;
      if (fromIdx < toIdx) toIdx -= 1;
      if (fromIdx === toIdx) return;
      const copy = [...blocks];
      const [moved] = copy.splice(fromIdx, 1);
      copy.splice(toIdx, 0, moved);
      commit(copy);
      return;
    }

    // 2. 从上方 R2 媒体抽屉拖入的已有文件
    if (mediaJson) {
      try {
        const item = JSON.parse(mediaJson) as MediaItem;
        const name = (item.key.split('/').pop() ?? '').replace(/\.[^.]+$/, '');
        const blk = blockFromDroppedUrl(item.url, name);
        if (blk) {
          insertBlocksAt(targetIndex, [blk]);
          onNotify('已从 R2 媒体库拖入文章');
        }
      } catch {
        // 忽略无效 JSON
      }
      return;
    }

    // 3. 从电脑桌面/文件夹直接拖入的本地图片、视频或 PDF
    if (dt.files && dt.files.length > 0) {
      await uploadAndInsertFiles(Array.from(dt.files), targetIndex);
      return;
    }

    // 4. 从浏览器地址栏或网页直接拖入的链接（自动识别视频/图片/PDF/网页卡片）
    const uriList = dt.getData('text/uri-list') || dt.getData('text/plain') || '';
    const firstUrl = uriList
      .split('\n')
      .map((l) => l.trim())
      .find((l) => l && !l.startsWith('#') && /^https?:\/\//i.test(l));

    if (firstUrl) {
      const blk = blockFromDroppedUrl(firstUrl);
      if (blk) {
        insertBlocksAt(targetIndex, [blk]);
        onNotify(
          blk.type === 'video'
            ? '已识别为视频链接并插入'
            : blk.type === 'image'
              ? '已识别为图片链接并插入'
              : '已创建富链接卡片并插入'
        );
      }
    }
  };

  /** 支持 Ctrl+V 直接粘贴截图上传 */
  const handlePaste = async (e: React.ClipboardEvent, afterIndex: number) => {
    const items = e.clipboardData?.items;
    if (!items) return;
    const files: File[] = [];
    for (const item of Array.from(items)) {
      if (item.kind === 'file') {
        const f = item.getAsFile();
        if (f && (f.type.startsWith('image/') || f.type.startsWith('video/') || f.type === 'application/pdf')) {
          files.push(f);
        }
      }
    }
    if (files.length > 0) {
      e.preventDefault();
      await uploadAndInsertFiles(files, afterIndex + 1);
    }
  };

  const addQuickBlock = (kind: EditorBlock['type'] | 'ext-video') => {
    const end = blocks.length;
    if (kind === 'ext-video') {
      const url = window.prompt('粘贴视频链接（支持 Bilibili BV、YouTube 或 MP4 直链）：');
      if (!url?.trim()) return;
      const caption = window.prompt('视频标题说明（可选）：', '嵌入视频') ?? '';
      insertBlocksAt(end, [{ id: newBlockId(), type: 'video', url: url.trim(), caption: caption.trim() }]);
      return;
    }
    if (kind === 'link') {
      const url = window.prompt('输入网页链接 URL（https://...）：', 'https://');
      if (!url?.trim()) return;
      const title = window.prompt('链接卡片标题：', '参考链接') ?? '参考链接';
      const desc = window.prompt('一句话简介（可选）：', '') ?? '';
      insertBlocksAt(end, [
        { id: newBlockId(), type: 'link', url: url.trim(), title: title.trim(), desc: desc.trim() },
      ]);
      return;
    }
    switch (kind) {
      case 'paragraph':
        insertBlocksAt(end, [{ id: newBlockId(), type: 'paragraph', text: '' }]);
        break;
      case 'heading':
        insertBlocksAt(end, [{ id: newBlockId(), type: 'heading', level: 2, text: '新章节标题' }]);
        break;
      case 'layout':
        insertBlocksAt(end, [
          { id: newBlockId(), type: 'layout', config: applyPreset('side3-left-hero-right') },
        ]);
        break;
      case 'math':
        insertBlocksAt(end, [
          {
            id: newBlockId(),
            type: 'math',
            expr: '\\mathbb{E}[R_t] = R_f + \\beta(\\mathbb{E}[R_m] - R_f)',
          },
        ]);
        break;
      case 'table':
        insertBlocksAt(end, [
          {
            id: newBlockId(),
            type: 'table',
            headers: ['变量', '样本均值', '标准差'],
            rows: [
              ['指标 A', '12.4%', '2.1%'],
              ['指标 B', '8.7%', '1.5%'],
            ],
          },
        ]);
        break;
      case 'callout':
        insertBlocksAt(end, [
          {
            id: newBlockId(),
            type: 'callout',
            kind: 'ABSTRACT',
            text: '在此撰写本文的核心论点、方法与结论。',
          },
        ]);
        break;
      case 'code':
        insertBlocksAt(end, [
          { id: newBlockId(), type: 'code', lang: 'python', code: 'print("Kuss Archive")' },
        ]);
        break;
      case 'quote':
        insertBlocksAt(end, [{ id: newBlockId(), type: 'quote', text: '引用内容' }]);
        break;
      case 'list':
        insertBlocksAt(end, [{ id: newBlockId(), type: 'list', ordered: false, text: '要点一\n要点二' }]);
        break;
      case 'footnote': {
        const count = blocks.filter((b) => b.type === 'footnote').length + 1;
        insertBlocksAt(end, [
          {
            id: newBlockId(),
            type: 'footnote',
            fnId: String(count),
            text: '参考文献或注释说明（正文中使用 [^' + count + '] 引用）',
          },
        ]);
        break;
      }
      case 'divider':
        insertBlocksAt(end, [{ id: newBlockId(), type: 'divider' }]);
        break;
      default:
        break;
    }
  };

  return (
    <div
      className={`blk-editor ${isExternalDrag ? 'is-external-drag' : ''}`}
      onDragOver={(e) => {
        e.preventDefault();
        if (!draggingId) setIsExternalDrag(true);
      }}
      onDragLeave={(e) => {
        if (!e.currentTarget.contains(e.relatedTarget as Node | null)) {
          setIsExternalDrag(false);
          setDropIndex(null);
        }
      }}
      onDrop={(e) => handleDropAt(e, dropIndex ?? blocks.length)}
    >
      {/* 顶部快速插入工具栏 */}
      <div className="md-toolbar">
        <input
          ref={fileImgRef}
          type="file"
          multiple
          accept="image/jpeg,image/png,image/webp,image/gif,image/avif"
          style={{ display: 'none' }}
          onChange={(e) => {
            uploadAndInsertFiles(Array.from(e.target.files ?? []), blocks.length);
            e.target.value = '';
          }}
        />
        <input
          ref={fileVideoRef}
          type="file"
          accept="video/mp4,video/webm,video/quicktime"
          style={{ display: 'none' }}
          onChange={(e) => {
            uploadAndInsertFiles(Array.from(e.target.files ?? []), blocks.length);
            e.target.value = '';
          }}
        />
        <input
          ref={filePdfRef}
          type="file"
          accept="application/pdf"
          style={{ display: 'none' }}
          onChange={(e) => {
            uploadAndInsertFiles(Array.from(e.target.files ?? []), blocks.length);
            e.target.value = '';
          }}
        />

        <button type="button" className="tb-btn" onClick={() => addQuickBlock('paragraph')}>
          + 段落
        </button>
        <button type="button" className="tb-btn" onClick={() => addQuickBlock('heading')}>
          + 标题
        </button>
        <span className="tb-sep" />
        <button type="button" className="tb-btn tb-btn--accent" onClick={() => addQuickBlock('layout')}>
          ⊞ 多图/视频拼版
        </button>
        <span className="tb-sep" />
        <button type="button" className="tb-btn" onClick={() => fileImgRef.current?.click()}>
          上传图片
        </button>
        <button type="button" className="tb-btn" onClick={() => fileVideoRef.current?.click()}>
          上传视频
        </button>
        <button type="button" className="tb-btn" onClick={() => addQuickBlock('ext-video')}>
          外链视频
        </button>
        <button type="button" className="tb-btn" onClick={() => addQuickBlock('link')}>
          链接卡片
        </button>
        <button type="button" className="tb-btn" onClick={() => filePdfRef.current?.click()}>
          PDF 附件
        </button>
        <span className="tb-sep" />
        <button type="button" className="tb-btn" onClick={() => addQuickBlock('math')}>
          ∑ 公式块
        </button>
        <button type="button" className="tb-btn" onClick={() => addQuickBlock('table')}>
          三线表
        </button>
        <button type="button" className="tb-btn" onClick={() => addQuickBlock('callout')}>
          摘要/定理框
        </button>
        <button type="button" className="tb-btn" onClick={() => addQuickBlock('list')}>
          列表
        </button>
        <button type="button" className="tb-btn" onClick={() => addQuickBlock('code')}>
          代码块
        </button>
        <button type="button" className="tb-btn" onClick={() => addQuickBlock('footnote')}>
          脚注
        </button>
        <button type="button" className="tb-btn" onClick={() => addQuickBlock('divider')}>
          分隔线
        </button>
      </div>

      {/* 拖拽提示横幅 */}
      <div className="blk-drop-hint">
        <span>
          支持直接从电脑<strong>拖入图片、视频（MP4/WebM）、PDF</strong>，或直接从浏览器<strong>拖入网页/B站/YouTube 链接</strong>到任意位置；按住每块左侧 <strong>⋮⋮</strong> 可自由上下拖动排序（也支持 Ctrl+V 粘贴截图）。
        </span>
        {uploadingCount > 0 && <strong className="blk-uploading">正在上传 {uploadingCount} 个文件到 R2…</strong>}
      </div>

      {/* 积木画布 */}
      <div className="blk-canvas">
        {blocks.map((block, index) => {
          const isDropBefore = dropIndex === index;
          const isDropAfter = dropIndex === index + 1 && index === blocks.length - 1;
          const isMediaBlock =
            block.type === 'image' ||
            block.type === 'video' ||
            block.type === 'layout' ||
            block.type === 'link' ||
            block.type === 'pdf';

          return (
            <div
              key={block.id}
              className={`blk-row ${draggingId === block.id ? 'is-dragging' : ''} ${
                isDropBefore ? 'is-drop-before' : ''
              } ${isDropAfter ? 'is-drop-after' : ''}`}
              onDragOver={(e) => {
                e.preventDefault();
                e.stopPropagation();
                const rect = e.currentTarget.getBoundingClientRect();
                const inTopHalf = e.clientY < rect.top + rect.height / 2;
                setDropIndex(inTopHalf ? index : index + 1);
              }}
              onDrop={(e) => {
                const rect = e.currentTarget.getBoundingClientRect();
                const inTopHalf = e.clientY < rect.top + rect.height / 2;
                handleDropAt(e, inTopHalf ? index : index + 1);
              }}
              onPaste={(e) => handlePaste(e, index)}
            >
              {/* 左侧拖拽手柄与上下微调 */}
              <div className="blk-gutter">
                <button
                  type="button"
                  className="blk-handle"
                  draggable
                  title="按住上下拖动此模块到想要的位置"
                  onDragStart={(e) => {
                    setDraggingId(block.id);
                    e.dataTransfer.setData(MIME_BLOCK_ID, block.id);
                    e.dataTransfer.effectAllowed = 'move';
                  }}
                  onDragEnd={() => {
                    setDraggingId(null);
                    setDropIndex(null);
                  }}
                >
                  ⋮⋮
                </button>
              </div>

              {/* 积木主体 */}
              <div className={`blk-card ${isMediaBlock ? 'is-media' : ''}`}>
                <div
                  className="blk-card__bar"
                  draggable
                  onDragStart={(e) => {
                    setDraggingId(block.id);
                    e.dataTransfer.setData(MIME_BLOCK_ID, block.id);
                    e.dataTransfer.effectAllowed = 'move';
                  }}
                  onDragEnd={() => {
                    setDraggingId(null);
                    setDropIndex(null);
                  }}
                  title="也可按住此标题条拖动排序"
                >
                  <span className="blk-card__tag">{blockTypeBadge(block)}</span>
                  <div className="blk-card__tools">
                    <button
                      type="button"
                      className="blk-mini-btn"
                      disabled={index === 0}
                      onClick={() => moveBlockByDelta(index, -1)}
                      title="上移一位"
                    >
                      ↑
                    </button>
                    <button
                      type="button"
                      className="blk-mini-btn"
                      disabled={index === blocks.length - 1}
                      onClick={() => moveBlockByDelta(index, 1)}
                      title="下移一位"
                    >
                      ↓
                    </button>
                    <button
                      type="button"
                      className="blk-mini-btn"
                      onClick={() =>
                        insertBlocksAt(index + 1, [{ id: newBlockId(), type: 'paragraph', text: '' }])
                      }
                      title="在下方插入新段落"
                    >
                      +
                    </button>
                    <button
                      type="button"
                      className="blk-mini-btn is-del"
                      onClick={() => removeBlock(block.id)}
                      title="删除此模块"
                    >
                      ×
                    </button>
                  </div>
                </div>

                {/* 不同类型积木的可视化编辑界面 */}
                <div className="blk-card__body">
                  {block.type === 'heading' && (
                    <div className="blk-heading-row">
                      <select
                        className="select select--sm"
                        value={block.level}
                        onChange={(e) =>
                          updateBlock(block.id, (b) =>
                            b.type === 'heading'
                              ? { ...b, level: Number(e.target.value) as 1 | 2 | 3 }
                              : b
                          )
                        }
                      >
                        <option value={1}>H1 一级标题</option>
                        <option value={2}>H2 二级标题</option>
                        <option value={3}>H3 三级标题</option>
                      </select>
                      <input
                        className={`input blk-heading-input is-lv${block.level}`}
                        value={block.text}
                        onChange={(e) =>
                          updateBlock(block.id, (b) =>
                            b.type === 'heading' ? { ...b, text: e.target.value } : b
                          )
                        }
                        placeholder="输入章节标题（自动生成目录）"
                      />
                    </div>
                  )}

                  {block.type === 'paragraph' && (
                    <textarea
                      className="blk-textarea"
                      rows={Math.max(2, Math.min(10, block.text.split('\n').length + 1))}
                      value={block.text}
                      onChange={(e) =>
                        updateBlock(block.id, (b) =>
                          b.type === 'paragraph' ? { ...b, text: e.target.value } : b
                        )
                      }
                      placeholder="输入正文段落（支持 **加粗**、$行内公式$、[文字链接](url)、[^1] 脚注；可直接粘贴截图或拖入文件）"
                    />
                  )}

                  {block.type === 'image' && (
                    <div className="blk-media-editor">
                      <div className="blk-img-stage">
                        {block.url ? (
                          <img
                            src={block.url}
                            alt={block.caption}
                            style={{ width: `${block.width}%` }}
                            draggable={false}
                          />
                        ) : (
                          <div className="blk-placeholder">请输入图片地址或拖入图片</div>
                        )}
                      </div>
                      <div className="blk-media-fields">
                        <input
                          className="input"
                          value={block.caption}
                          onChange={(e) =>
                            updateBlock(block.id, (b) =>
                              b.type === 'image' ? { ...b, caption: e.target.value } : b
                            )
                          }
                          placeholder="论文图注说明（显示为 Fig.N — 说明）"
                        />
                        <div className="blk-width-row">
                          <label>显示宽度：{block.width}%</label>
                          <input
                            type="range"
                            min={35}
                            max={100}
                            step={5}
                            value={block.width}
                            onChange={(e) =>
                              updateBlock(block.id, (b) =>
                                b.type === 'image' ? { ...b, width: Number(e.target.value) } : b
                              )
                            }
                          />
                        </div>
                        <input
                          className="input input--sm"
                          value={block.url}
                          onChange={(e) =>
                            updateBlock(block.id, (b) =>
                              b.type === 'image' ? { ...b, url: e.target.value } : b
                            )
                          }
                          placeholder="/media/... 或 https://..."
                        />
                      </div>
                    </div>
                  )}

                  {block.type === 'video' && (
                    <div className="blk-media-editor">
                      <div className="blk-video-stage">{renderVideoPreview(block.url)}</div>
                      <div className="grid-2" style={{ marginTop: 10 }}>
                        <input
                          className="input"
                          value={block.caption}
                          onChange={(e) =>
                            updateBlock(block.id, (b) =>
                              b.type === 'video' ? { ...b, caption: e.target.value } : b
                            )
                          }
                          placeholder="视频标题说明"
                        />
                        <input
                          className="input"
                          value={block.url}
                          onChange={(e) =>
                            updateBlock(block.id, (b) =>
                              b.type === 'video' ? { ...b, url: e.target.value } : b
                            )
                          }
                          placeholder="R2 /media/...mp4 或 B站 / YouTube 链接"
                        />
                      </div>
                    </div>
                  )}

                  {block.type === 'layout' && (
                    <LayoutBlockEditor
                      blockId={block.id}
                      config={block.config}
                      onChange={(nextConfig) =>
                        updateBlock(block.id, (b) =>
                          b.type === 'layout' ? { ...b, config: nextConfig } : b
                        )
                      }
                      onMediaUploaded={onMediaUploaded}
                      onNotify={onNotify}
                    />
                  )}

                  {block.type === 'link' && (
                    <div className="blk-link-editor">
                      <div className="grid-2">
                        <input
                          className="input"
                          value={block.title}
                          onChange={(e) =>
                            updateBlock(block.id, (b) =>
                              b.type === 'link' ? { ...b, title: e.target.value } : b
                            )
                          }
                          placeholder="链接卡片标题"
                        />
                        <input
                          className="input"
                          value={block.url}
                          onChange={(e) =>
                            updateBlock(block.id, (b) =>
                              b.type === 'link' ? { ...b, url: e.target.value } : b
                            )
                          }
                          placeholder="https://..."
                        />
                      </div>
                      <input
                        className="input"
                        style={{ marginTop: 8 }}
                        value={block.desc}
                        onChange={(e) =>
                          updateBlock(block.id, (b) =>
                            b.type === 'link' ? { ...b, desc: e.target.value } : b
                          )
                        }
                        placeholder="一句话简介（可选）"
                      />
                    </div>
                  )}

                  {block.type === 'pdf' && (
                    <div className="grid-2">
                      <input
                        className="input"
                        value={block.title}
                        onChange={(e) =>
                          updateBlock(block.id, (b) =>
                            b.type === 'pdf' ? { ...b, title: e.target.value } : b
                          )
                        }
                        placeholder="PDF 论文附件标题"
                      />
                      <input
                        className="input"
                        value={block.url}
                        onChange={(e) =>
                          updateBlock(block.id, (b) =>
                            b.type === 'pdf' ? { ...b, url: e.target.value } : b
                          )
                        }
                        placeholder="/media/...pdf"
                      />
                    </div>
                  )}

                  {block.type === 'math' && (
                    <div>
                      <textarea
                        className="textarea textarea--mono"
                        rows={2}
                        value={block.expr}
                        onChange={(e) =>
                          updateBlock(block.id, (b) =>
                            b.type === 'math' ? { ...b, expr: e.target.value } : b
                          )
                        }
                        placeholder="LaTeX 公式，例如 \int_0^\infty e^{-x^2} dx = \frac{\sqrt{\pi}}{2}"
                      />
                      <div
                        className="blk-math-preview"
                        dangerouslySetInnerHTML={{ __html: renderMathHtml(block.expr) }}
                      />
                    </div>
                  )}

                  {block.type === 'table' && (
                    <div className="blk-table-editor">
                      <div className="paper-table-wrap" style={{ margin: '0 0 8px' }}>
                        <table className="paper-table blk-edit-table">
                          <thead>
                            <tr>
                              {block.headers.map((h, ci) => (
                                <th key={ci}>
                                  <input
                                    className="blk-cell-input is-head"
                                    value={h}
                                    onChange={(e) =>
                                      updateBlock(block.id, (b) => {
                                        if (b.type !== 'table') return b;
                                        const headers = [...b.headers];
                                        headers[ci] = e.target.value;
                                        return { ...b, headers };
                                      })
                                    }
                                  />
                                </th>
                              ))}
                              <th style={{ width: 32 }} />
                            </tr>
                          </thead>
                          <tbody>
                            {block.rows.map((row, ri) => (
                              <tr key={ri}>
                                {block.headers.map((_, ci) => (
                                  <td key={ci}>
                                    <input
                                      className="blk-cell-input"
                                      value={row[ci] ?? ''}
                                      onChange={(e) =>
                                        updateBlock(block.id, (b) => {
                                          if (b.type !== 'table') return b;
                                          const rows = b.rows.map((r, rIdx) =>
                                            rIdx === ri
                                              ? b.headers.map((__, cIdx) =>
                                                  cIdx === ci ? e.target.value : r[cIdx] ?? ''
                                                )
                                              : r
                                          );
                                          return { ...b, rows };
                                        })
                                      }
                                    />
                                  </td>
                                ))}
                                <td>
                                  <button
                                    type="button"
                                    className="blk-mini-btn is-del"
                                    onClick={() =>
                                      updateBlock(block.id, (b) =>
                                        b.type === 'table'
                                          ? { ...b, rows: b.rows.filter((_, idx) => idx !== ri) }
                                          : b
                                      )
                                    }
                                    title="删除此行"
                                  >
                                    ×
                                  </button>
                                </td>
                              </tr>
                            ))}
                          </tbody>
                        </table>
                      </div>
                      <div className="blk-table-actions">
                        <button
                          type="button"
                          className="tb-btn"
                          onClick={() =>
                            updateBlock(block.id, (b) =>
                              b.type === 'table'
                                ? { ...b, rows: [...b.rows, b.headers.map(() => '')] }
                                : b
                            )
                          }
                        >
                          + 加一行
                        </button>
                        <button
                          type="button"
                          className="tb-btn"
                          onClick={() =>
                            updateBlock(block.id, (b) =>
                              b.type === 'table'
                                ? {
                                    ...b,
                                    headers: [...b.headers, `列 ${b.headers.length + 1}`],
                                    rows: b.rows.map((r) => [...r, '']),
                                  }
                                : b
                            )
                          }
                        >
                          + 加一列
                        </button>
                        {block.headers.length > 1 && (
                          <button
                            type="button"
                            className="tb-btn"
                            onClick={() =>
                              updateBlock(block.id, (b) =>
                                b.type === 'table'
                                  ? {
                                      ...b,
                                      headers: b.headers.slice(0, -1),
                                      rows: b.rows.map((r) => r.slice(0, -1)),
                                    }
                                  : b
                              )
                            }
                          >
                            - 删末列
                          </button>
                        )}
                      </div>
                    </div>
                  )}

                  {block.type === 'callout' && (
                    <div>
                      <select
                        className="select select--sm"
                        style={{ marginBottom: 8 }}
                        value={block.kind}
                        onChange={(e) =>
                          updateBlock(block.id, (b) =>
                            b.type === 'callout'
                              ? { ...b, kind: e.target.value as CalloutKind }
                              : b
                          )
                        }
                      >
                        <option value="ABSTRACT">ABSTRACT · 摘要</option>
                        <option value="THEOREM">THEOREM · 定理</option>
                        <option value="NOTE">NOTE · 注释</option>
                        <option value="TIP">TIP · 提示</option>
                        <option value="WARNING">WARNING · 注意</option>
                      </select>
                      <textarea
                        className="blk-textarea"
                        rows={3}
                        value={block.text}
                        onChange={(e) =>
                          updateBlock(block.id, (b) =>
                            b.type === 'callout' ? { ...b, text: e.target.value } : b
                          )
                        }
                      />
                    </div>
                  )}

                  {block.type === 'quote' && (
                    <textarea
                      className="blk-textarea blk-textarea--quote"
                      rows={2}
                      value={block.text}
                      onChange={(e) =>
                        updateBlock(block.id, (b) =>
                          b.type === 'quote' ? { ...b, text: e.target.value } : b
                        )
                      }
                      placeholder="输入引文"
                    />
                  )}

                  {block.type === 'code' && (
                    <div>
                      <input
                        className="input input--sm"
                        style={{ width: 160, marginBottom: 6 }}
                        value={block.lang}
                        onChange={(e) =>
                          updateBlock(block.id, (b) =>
                            b.type === 'code' ? { ...b, lang: e.target.value } : b
                          )
                        }
                        placeholder="语言（如 python / sql）"
                      />
                      <textarea
                        className="textarea textarea--mono"
                        rows={Math.max(4, block.code.split('\n').length + 1)}
                        value={block.code}
                        onChange={(e) =>
                          updateBlock(block.id, (b) =>
                            b.type === 'code' ? { ...b, code: e.target.value } : b
                          )
                        }
                      />
                    </div>
                  )}

                  {block.type === 'list' && (
                    <div>
                      <label className="blk-inline-check">
                        <input
                          type="checkbox"
                          checked={block.ordered}
                          onChange={(e) =>
                            updateBlock(block.id, (b) =>
                              b.type === 'list' ? { ...b, ordered: e.target.checked } : b
                            )
                          }
                        />
                        使用数字编号列表（每行一项；也可写 `[x] 已完成` 生成任务清单）
                      </label>
                      <textarea
                        className="blk-textarea"
                        rows={Math.max(2, block.text.split('\n').length + 1)}
                        value={block.text}
                        onChange={(e) =>
                          updateBlock(block.id, (b) =>
                            b.type === 'list' ? { ...b, text: e.target.value } : b
                          )
                        }
                      />
                    </div>
                  )}

                  {block.type === 'footnote' && (
                    <div className="blk-fn-row">
                      <input
                        className="input"
                        style={{ width: 72 }}
                        value={block.fnId}
                        onChange={(e) =>
                          updateBlock(block.id, (b) =>
                            b.type === 'footnote' ? { ...b, fnId: e.target.value } : b
                          )
                        }
                        placeholder="1"
                      />
                      <input
                        className="input"
                        value={block.text}
                        onChange={(e) =>
                          updateBlock(block.id, (b) =>
                            b.type === 'footnote' ? { ...b, text: e.target.value } : b
                          )
                        }
                        placeholder="脚注或参考文献详细内容"
                      />
                    </div>
                  )}

                  {block.type === 'divider' && <hr className="paper-hr" style={{ margin: '8px 0' }} />}
                </div>
              </div>
            </div>
          );
        })}

        {/* 画布底部拖放接收区 */}
        <div
          className={`blk-tail-drop ${dropIndex === blocks.length ? 'is-active' : ''}`}
          onDragOver={(e) => {
            e.preventDefault();
            e.stopPropagation();
            setDropIndex(blocks.length);
          }}
          onDrop={(e) => handleDropAt(e, blocks.length)}
        >
          拖入图片 / 视频 / PDF / 网页链接到此处，或将上方模块拖至末尾
        </div>
      </div>
    </div>
  );
}
