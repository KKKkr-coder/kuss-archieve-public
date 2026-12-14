import { useRef, useState } from 'react';
import { adminApi, type MediaItem } from './adminApi';

type Props = {
  label: string;
  hint?: string;
  value?: string;
  media: MediaItem[];
  onChange: (nextUrl: string) => void;
  onMediaUploaded: (item: MediaItem) => void;
  onError: (msg: string) => void;
};

/** 通用图片字段：支持直传 R2、从已有媒体库挑选、粘贴链接或清空 */
export default function ImageField({
  label,
  hint,
  value = '',
  media,
  onChange,
  onMediaUploaded,
  onError,
}: Props) {
  const fileRef = useRef<HTMLInputElement>(null);
  const [uploading, setUploading] = useState(false);

  const handleFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    setUploading(true);
    try {
      const res = await adminApi.uploadMedia(file);
      onMediaUploaded(res.item);
      onChange(res.item.url);
    } catch (err) {
      onError(err instanceof Error ? err.message : '图片上传失败');
    } finally {
      setUploading(false);
    }
  };

  return (
    <div className="field">
      <label className="field__label">{label}</label>
      {hint && <div className="field__hint">{hint}</div>}
      <div className="img-field">
        <div className="img-field__preview">
          {value ? <img src={value} alt="" /> : <span>无图</span>}
        </div>
        <div className="img-field__controls">
          <input
            type="text"
            className="input"
            value={value}
            onChange={(e) => onChange(e.target.value)}
            placeholder="/media/uploads/... 或 https://..."
          />
          <div className="img-field__actions">
            <input
              ref={fileRef}
              type="file"
              accept="image/jpeg,image/png,image/webp,image/gif,image/avif"
              style={{ display: 'none' }}
              onChange={handleFile}
            />
            <button
              type="button"
              className="btn btn--secondary"
              disabled={uploading}
              onClick={() => fileRef.current?.click()}
            >
              {uploading ? '上传中…' : '上传图片到 R2'}
            </button>
            {media.length > 0 && (
              <select
                className="select select--sm"
                value=""
                onChange={(e) => {
                  if (e.target.value) onChange(e.target.value);
                }}
              >
                <option value="">从媒体库选择…</option>
                {media.map((m) => (
                  <option key={m.key} value={m.url}>
                    {m.key.split('/').pop()}
                  </option>
                ))}
              </select>
            )}
            {value && (
              <button type="button" className="btn btn--ghost" onClick={() => onChange('')}>
                清除
              </button>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
