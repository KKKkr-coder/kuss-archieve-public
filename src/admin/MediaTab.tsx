import { useRef, useState } from 'react';
import { adminApi, type MediaItem } from './adminApi';

type Props = {
  media: MediaItem[];
  onRefresh: () => Promise<void>;
  onNotify: (msg: string, isError?: boolean) => void;
};

function formatSize(bytes: number) {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

function kindOf(item: MediaItem): 'image' | 'video' | 'pdf' {
  if (item.contentType.startsWith('video/') || /\.(mp4|webm|mov)$/i.test(item.key)) return 'video';
  if (item.contentType === 'application/pdf' || /\.pdf$/i.test(item.key)) return 'pdf';
  return 'image';
}

export default function MediaTab({ media, onRefresh, onNotify }: Props) {
  const inputRef = useRef<HTMLInputElement>(null);
  const [uploading, setUploading] = useState(false);

  const uploadFiles = async (files: FileList | null) => {
    if (!files || files.length === 0) return;
    setUploading(true);
    let okCount = 0;
    try {
      for (const file of Array.from(files)) {
        await adminApi.uploadMedia(file);
        okCount++;
      }
      onNotify(`成功上传 ${okCount} 个文件到 R2`);
      await onRefresh();
    } catch (err) {
      onNotify(err instanceof Error ? err.message : '上传失败', true);
    } finally {
      setUploading(false);
    }
  };

  const handleDelete = async (item: MediaItem) => {
    if (!window.confirm(`确定从 R2 永久删除文件 ${item.key} 吗？`)) return;
    try {
      await adminApi.deleteMedia(item.key);
      onNotify('文件已从 R2 删除');
      await onRefresh();
    } catch (err) {
      onNotify(err instanceof Error ? err.message : '删除失败', true);
    }
  };

  const copySnippet = async (item: MediaItem) => {
    const kind = kindOf(item);
    const name = item.key.split('/').pop() ?? 'media';
    const text =
      kind === 'video'
        ? `@video[${name}](${item.url})`
        : kind === 'pdf'
          ? `@pdf[${name}](${item.url})`
          : `![${name}](${item.url})`;
    try {
      await navigator.clipboard.writeText(text);
      onNotify(`已复制 Markdown 语法：${text}`);
    } catch {
      onNotify(text);
    }
  };

  return (
    <div className="single-pane">
      <div className="editor-bar">
        <div>
          <h2>R2 媒体库 ({media.length})</h2>
          <p className="editor-bar__desc">
            支持上传图片（≤15MB）、MP4/WebM/MOV 视频（≤80MB）与 PDF 论文附件（≤30MB）至 Cloudflare R2。
          </p>
        </div>
        <div>
          <input
            ref={inputRef}
            type="file"
            multiple
            accept="image/jpeg,image/png,image/webp,image/gif,image/avif,video/mp4,video/webm,video/quicktime,application/pdf"
            style={{ display: 'none' }}
            onChange={(e) => {
              uploadFiles(e.target.files);
              e.target.value = '';
            }}
          />
          <button
            type="button"
            className="btn btn--primary"
            disabled={uploading}
            onClick={() => inputRef.current?.click()}
          >
            {uploading ? '上传中…' : '+ 上传媒体文件'}
          </button>
        </div>
      </div>

      {media.length === 0 ? (
        <div className="pane-empty">R2 存储桶里还没有媒体文件，点击右上角「+ 上传媒体文件」开始上传。</div>
      ) : (
        <div className="media-grid">
          {media.map((item) => {
            const kind = kindOf(item);
            return (
              <div key={item.key} className="media-card">
                <div className="media-card__thumb">
                  {kind === 'image' && <img src={item.url} alt={item.key} loading="lazy" />}
                  {kind === 'video' && (
                    <video src={item.url} muted playsInline preload="metadata" />
                  )}
                  {kind === 'pdf' && <div className="media-card__pdf">PDF</div>}
                </div>
                <div className="media-card__meta">
                  <div className="media-card__name" title={item.key}>
                    {item.key.split('/').pop()}
                  </div>
                  <div className="media-card__info">
                    {kind.toUpperCase()} · {formatSize(item.size)}
                  </div>
                  <div className="media-card__actions">
                    <button
                      type="button"
                      className="btn btn--secondary"
                      onClick={() => copySnippet(item)}
                    >
                      复制插入语法
                    </button>
                    <button
                      type="button"
                      className="btn btn--ghost"
                      onClick={() => handleDelete(item)}
                    >
                      删除
                    </button>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
