import { useState, type ReactNode } from 'react';
import katex from 'katex';
import 'katex/dist/katex.min.css';
import {
  computeLayoutGrid,
  normalizeLayoutConfig,
  subFigureLabel,
} from './layoutTypes';

export interface TocHeading {
  id: string;
  level: 1 | 2 | 3;
  text: string;
}

export interface DocumentMeta {
  headings: TocHeading[];
  wordCount: number;
  readingMinutes: number;
}

export interface RenderMarkdownOptions {
  onZoomImage?: (src: string, caption?: string) => void;
  idPrefix?: string;
}

function isSafeUrl(url: string): boolean {
  const trimmed = url.trim();
  return (
    trimmed.startsWith('https://') ||
    trimmed.startsWith('http://') ||
    trimmed.startsWith('/') ||
    trimmed.startsWith('#') ||
    trimmed.startsWith('mailto:')
  );
}

function slugifyHeading(text: string, index: number, prefix: string): string {
  const base = text
    .trim()
    .toLowerCase()
    .replace(/[^\p{L}\p{N}\s-]/gu, '')
    .replace(/\s+/g, '-')
    .slice(0, 48);
  return `${prefix}h-${index}-${base || 'sec'}`;
}

function renderLatex(expr: string, displayMode: boolean): string {
  try {
    return katex.renderToString(expr.trim(), {
      displayMode,
      throwOnError: false,
      strict: 'ignore',
    });
  } catch {
    return expr;
  }
}

/** 解析视频链接：支持 YouTube、Bilibili 及 R2/直链 MP4/WebM */
function resolveVideoEmbed(url: string):
  | { kind: 'iframe'; src: string; provider: string }
  | { kind: 'native'; src: string }
  | null {
  const u = url.trim();
  if (!isSafeUrl(u)) return null;

  // YouTube
  const ytMatch = u.match(
    /(?:youtube\.com\/(?:watch\?v=|embed\/|shorts\/)|youtu\.be\/)([A-Za-z0-9_-]{11})/i
  );
  if (ytMatch) {
    return {
      kind: 'iframe',
      src: `https://www.youtube-nocookie.com/embed/${ytMatch[1]}`,
      provider: 'YouTube',
    };
  }

  // Bilibili BV
  const bvMatch = u.match(/bilibili\.com\/video\/(BV[A-Za-z0-9]+)/i);
  if (bvMatch) {
    return {
      kind: 'iframe',
      src: `https://player.bilibili.com/player.html?bvid=${bvMatch[1]}&high_quality=1&danmaku=0`,
      provider: 'Bilibili',
    };
  }

  // 直接视频文件或 /media/ 上传视频
  if (/\.(mp4|webm|mov|m4v|ogg)(\?.*)?$/i.test(u) || u.startsWith('/media/')) {
    return { kind: 'native', src: u };
  }

  return null;
}

/** 提取文章目录、字数与预计阅读时间 */
export function extractDocumentMeta(md: string, idPrefix = ''): DocumentMeta {
  const lines = md.replace(/\r\n/g, '\n').split('\n');
  const headings: TocHeading[] = [];
  let inCode = false;
  let inMath = false;

  for (const raw of lines) {
    const trimmed = raw.trim();
    if (trimmed.startsWith('```')) {
      inCode = !inCode;
      continue;
    }
    if (trimmed === '$$') {
      inMath = !inMath;
      continue;
    }
    if (inCode || inMath) continue;

    const m = trimmed.match(/^(#{1,3})\s+(.+)$/);
    if (m) {
      const level = m[1].length as 1 | 2 | 3;
      const text = m[2].replace(/[*_`~]/g, '').trim();
      if (text) {
        headings.push({
          id: slugifyHeading(text, headings.length + 1, idPrefix),
          level,
          text,
        });
      }
    }
  }

  // 统计字数：中文字符按单字计，英文按词计
  const plain = md
    .replace(/:::layout[\s\S]*?:::/g, ' ')
    .replace(/```[\s\S]*?```/g, ' ')
    .replace(/\$\$[\s\S]*?\$\$/g, ' ')
    .replace(/!\[[^\]]*\]\([^)]+\)/g, ' ')
    .replace(/@(?:video|link|pdf)\[[^\]]*\]\([^)]+\)/g, ' ');
  const cjkCount = (plain.match(/[\u4e00-\u9fff\u3400-\u4dbf]/g) ?? []).length;
  const latinWords = (plain.replace(/[\u4e00-\u9fff\u3400-\u4dbf]/g, ' ').match(/[A-Za-z0-9]+/g) ?? [])
    .length;
  const wordCount = cjkCount + latinWords;
  const readingMinutes = Math.max(1, Math.ceil(cjkCount / 360 + latinWords / 220));

  return { headings, wordCount, readingMinutes };
}

function CodeBlock({ lang, code }: { lang: string; code: string }) {
  const [copied, setCopied] = useState(false);

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(code);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1800);
    } catch {
      // 忽略剪贴板权限拒绝
    }
  };

  return (
    <div className="paper-code">
      <div className="paper-code__bar">
        <span className="paper-code__lang">{(lang || 'TEXT').toUpperCase()}</span>
        <button type="button" className="paper-code__copy" onClick={handleCopy}>
          {copied ? '已复制 ✓' : '复制代码'}
        </button>
      </div>
      <pre>
        <code>{code}</code>
      </pre>
    </div>
  );
}

const CALLOUT_LABELS: Record<string, { title: string; cls: string }> = {
  ABSTRACT: { title: 'ABSTRACT · 摘要', cls: 'abstract' },
  THEOREM: { title: 'THEOREM · 定理', cls: 'theorem' },
  NOTE: { title: 'NOTE · 注释', cls: 'note' },
  TIP: { title: 'TIP · 提示', cls: 'tip' },
  WARNING: { title: 'WARNING · 注意', cls: 'warning' },
};

function parseTableRow(line: string): string[] {
  let s = line.trim();
  if (s.startsWith('|')) s = s.slice(1);
  if (s.endsWith('|')) s = s.slice(0, -1);
  return s.split('|').map((cell) => cell.trim());
}

function isTableSeparator(line: string): boolean {
  const trimmed = line.trim();
  if (!trimmed.includes('|')) return false;
  const cells = parseTableRow(trimmed);
  return cells.length > 0 && cells.every((c) => /^:?-{2,}:?$/.test(c));
}

function parseTableAligns(line: string): Array<'left' | 'center' | 'right'> {
  return parseTableRow(line).map((cell) => {
    const left = cell.startsWith(':');
    const right = cell.endsWith(':');
    if (left && right) return 'center';
    if (right) return 'right';
    return 'left';
  });
}

function domainOf(url: string): string {
  try {
    return new URL(url).hostname.replace(/^www\./, '');
  } catch {
    return url.startsWith('/media/') ? 'ATTACHMENT' : 'LINK';
  }
}

/**
 * 论文级 + 多媒体博客 Markdown 渲染器：
 * 支持图片图注与缩放、视频嵌入（R2 MP4/WebM + YouTube + Bilibili）、
 * 链接与引用卡片、PDF 附件、KaTeX 数学公式（行内与公式块）、
 * 学术三线表、脚注与参考文献互跳、Abstract/Theorem 框、代码块一键复制与自动目录锚点。
 */
export function renderMarkdown(md: string, options: RenderMarkdownOptions = {}): ReactNode {
  const idPrefix = options.idPrefix ?? '';
  const rawLines = md.replace(/\r\n/g, '\n').split('\n');

  // 第 1 遍：收集脚注定义 [^id]: 内容（支持缩进多行续接）
  const footnoteDefs = new Map<string, string>();
  const bodyLines: string[] = [];
  for (let idx = 0; idx < rawLines.length; idx++) {
    const m = rawLines[idx].match(/^\[\^([^\]]+)\]:\s*(.*)$/);
    if (m) {
      const fnId = m[1].trim();
      const parts = [m[2].trim()];
      while (idx + 1 < rawLines.length && /^\s{2,}\S/.test(rawLines[idx + 1])) {
        idx++;
        parts.push(rawLines[idx].trim());
      }
      footnoteDefs.set(fnId, parts.join(' '));
    } else {
      bodyLines.push(rawLines[idx]);
    }
  }

  // 按正文引用顺序为脚注编号
  const citedFootnotes: string[] = [];
  const getFootnoteNumber = (fnId: string): number => {
    const existing = citedFootnotes.indexOf(fnId);
    if (existing !== -1) return existing + 1;
    citedFootnotes.push(fnId);
    return citedFootnotes.length;
  };

  const renderInline = (text: string): ReactNode[] => {
    const parts: ReactNode[] = [];
    // 优先级：行内代码 > 行内图片 > 链接 > 脚注引用 > 行内公式 > 粗体 > 高亮 > 删除线 > 斜体
    const regex =
      /(`[^`\n]+`|!\[([^\]]*)\]\(([^)\s]+)\)|\[([^\]]+)\]\(([^)\s]+)\)|\[\^([^\]]+)\]|(?<!\\)\$([^$\n]+?)(?<!\\)\$|\*\*([^*\n]+)\*\*|==([^=\n]+)==|~~([^~\n]+)~~|\*([^*\n]+)\*)/g;
    let lastIndex = 0;
    let match: RegExpExecArray | null;
    let k = 0;

    while ((match = regex.exec(text)) !== null) {
      if (match.index > lastIndex) {
        parts.push(text.slice(lastIndex, match.index).replace(/\\\$/g, '$'));
      }
      const token = match[0];

      if (token.startsWith('`')) {
        parts.push(<code key={k++}>{token.slice(1, -1)}</code>);
      } else if (match[2] !== undefined && match[3] !== undefined) {
        // 行内图片
        const alt = match[2];
        const src = match[3];
        if (isSafeUrl(src)) {
          parts.push(
            <img
              key={k++}
              className="paper-inline-img"
              src={src}
              alt={alt}
              loading="lazy"
              onClick={() => options.onZoomImage?.(src, alt)}
            />
          );
        } else {
          parts.push(token);
        }
      } else if (match[4] !== undefined && match[5] !== undefined) {
        // 超链接
        const label = match[4];
        const href = match[5];
        if (isSafeUrl(href)) {
          const isExternal = href.startsWith('http://') || href.startsWith('https://');
          parts.push(
            <a
              key={k++}
              className="paper-link"
              href={href}
              target={isExternal ? '_blank' : undefined}
              rel={isExternal ? 'noreferrer noopener' : undefined}
            >
              {label}
              {isExternal && (
                <span className="paper-link__ext" aria-hidden>
                  ↗
                </span>
              )}
            </a>
          );
        } else {
          parts.push(label);
        }
      } else if (match[6] !== undefined) {
        // 脚注引用 [^1]
        const fnId = match[6].trim();
        const num = getFootnoteNumber(fnId);
        parts.push(
          <sup key={k++} id={`${idPrefix}fnref-${num}`} className="paper-fn-ref">
            <a
              href={`#${idPrefix}fn-${num}`}
              onClick={(e) => {
                e.preventDefault();
                document
                  .getElementById(`${idPrefix}fn-${num}`)
                  ?.scrollIntoView({ behavior: 'smooth', block: 'center' });
              }}
              title={footnoteDefs.get(fnId) ?? `脚注 ${num}`}
            >
              [{num}]
            </a>
          </sup>
        );
      } else if (match[7] !== undefined) {
        // 行内数学公式 $...$
        const expr = match[7];
        const html = renderLatex(expr, false);
        parts.push(
          <span
            key={k++}
            className="paper-math-inline"
            dangerouslySetInnerHTML={{ __html: html }}
          />
        );
      } else if (match[8] !== undefined) {
        parts.push(<strong key={k++}>{renderInline(match[8])}</strong>);
      } else if (match[9] !== undefined) {
        parts.push(<mark key={k++} className="paper-mark">{renderInline(match[9])}</mark>);
      } else if (match[10] !== undefined) {
        parts.push(<del key={k++}>{renderInline(match[10])}</del>);
      } else if (match[11] !== undefined) {
        parts.push(<em key={k++}>{renderInline(match[11])}</em>);
      }

      lastIndex = regex.lastIndex;
    }

    if (lastIndex < text.length) {
      parts.push(text.slice(lastIndex).replace(/\\\$/g, '$'));
    }
    return parts;
  };

  const blocks: ReactNode[] = [];
  let i = 0;
  let key = 0;
  let headingIdx = 0;
  let figureIdx = 0;
  let equationIdx = 0;

  while (i < bodyLines.length) {
    const rawLine = bodyLines[i];
    const line = rawLine.trim();

    if (!line) {
      i++;
      continue;
    }

    // 0. 多图/视频自由拼版块 :::layout ... :::
    if (line === ':::layout') {
      const jsonLines: string[] = [];
      i++;
      while (i < bodyLines.length && bodyLines[i].trim() !== ':::') {
        jsonLines.push(bodyLines[i]);
        i++;
      }
      if (i < bodyLines.length) i++;
      try {
        const parsed = JSON.parse(jsonLines.join('\n'));
        const cfg = normalizeLayoutConfig(parsed);
        if (cfg && cfg.items.length > 0) {
          const { containerStyle, itemStyles } = computeLayoutGrid(cfg);
          const isSideHero =
            cfg.preset === 'side3-left-hero-right' || cfg.preset === 'hero-left-side3-right';
          figureIdx++;
          blocks.push(
            <figure key={key++} className="paper-figure paper-layout-figure">
              <div
                className={`paper-layout-grid is-${cfg.preset} fit-${cfg.fit} ${
                  isSideHero ? 'is-side-hero' : ''
                }`}
                style={containerStyle}
              >
                {cfg.items.map((item, idx) => {
                  const sub = cfg.subLabels ? subFigureLabel(idx) : '';
                  const cellCaption = [sub, item.caption.trim()].filter(Boolean).join(' ');
                  const aspectStyle =
                    !isSideHero && cfg.aspect !== 'auto'
                      ? { aspectRatio: cfg.aspect }
                      : undefined;

                  return (
                    <div
                      key={item.id}
                      className={`paper-layout-cell is-${item.kind}`}
                      style={itemStyles[idx]}
                    >
                      {item.kind === 'note' ? (
                        <div className="paper-layout-note">
                          {cellCaption && <div className="paper-layout-note__head">{cellCaption}</div>}
                          <div className="paper-layout-note__body">
                            {renderInline(item.text ?? '')}
                          </div>
                        </div>
                      ) : item.kind === 'video' ? (
                        <div className="paper-layout-media" style={aspectStyle}>
                          {(() => {
                            const v = resolveVideoEmbed(item.url);
                            if (!v) return null;
                            return v.kind === 'iframe' ? (
                              <div className="paper-video-frame paper-video-frame--cell">
                                <iframe
                                  src={v.src}
                                  title={item.caption || v.provider}
                                  loading="lazy"
                                  allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
                                  allowFullScreen
                                />
                              </div>
                            ) : (
                              <video
                                className="paper-layout-video"
                                src={v.src}
                                controls
                                playsInline
                                preload="metadata"
                              />
                            );
                          })()}
                          {cellCaption && (
                            <div className="paper-layout-cell__cap">{cellCaption}</div>
                          )}
                        </div>
                      ) : (
                        <div className="paper-layout-media" style={aspectStyle}>
                          {item.url && isSafeUrl(item.url) && (
                            <button
                              type="button"
                              className="paper-layout-img-btn"
                              onClick={() =>
                                options.onZoomImage?.(item.url, cellCaption || cfg.caption || undefined)
                              }
                              title="点击放大查看"
                            >
                              <img src={item.url} alt={cellCaption} loading="lazy" />
                            </button>
                          )}
                          {cellCaption && (
                            <div className="paper-layout-cell__cap">{cellCaption}</div>
                          )}
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
              {cfg.caption && (
                <figcaption className="paper-figcaption">
                  <strong>Fig. {figureIdx}</strong> — {cfg.caption}
                </figcaption>
              )}
            </figure>
          );
        }
      } catch {
        // 忽略格式不完整的 layout 块
      }
      continue;
    }

    // 1. 围栏代码块 ```lang
    if (line.startsWith('```')) {
      const lang = line.slice(3).trim();
      const codeLines: string[] = [];
      i++;
      while (i < bodyLines.length && !bodyLines[i].trim().startsWith('```')) {
        codeLines.push(bodyLines[i]);
        i++;
      }
      if (i < bodyLines.length) i++;
      blocks.push(<CodeBlock key={key++} lang={lang} code={codeLines.join('\n')} />);
      continue;
    }

    // 2. 块级数学公式 $$ ... $$
    if (line.startsWith('$$')) {
      let expr = '';
      if (line.length > 4 && line.endsWith('$$')) {
        expr = line.slice(2, -2);
        i++;
      } else {
        const mathLines: string[] = [];
        const rest = line.slice(2).trim();
        if (rest) mathLines.push(rest);
        i++;
        while (i < bodyLines.length && !bodyLines[i].trim().endsWith('$$')) {
          mathLines.push(bodyLines[i]);
          i++;
        }
        if (i < bodyLines.length) {
          const closing = bodyLines[i].trim().slice(0, -2).trim();
          if (closing) mathLines.push(closing);
          i++;
        }
        expr = mathLines.join('\n');
      }
      equationIdx++;
      const html = renderLatex(expr, true);
      blocks.push(
        <div key={key++} className="paper-equation">
          <div
            className="paper-equation__body"
            dangerouslySetInnerHTML={{ __html: html }}
          />
          <span className="paper-equation__num">({equationIdx})</span>
        </div>
      );
      continue;
    }

    // 3. 视频嵌入 @video[标题](url)
    const videoMatch = line.match(/^@video\[([^\]]*)\]\(([^)\s]+)\)$/);
    if (videoMatch) {
      const caption = videoMatch[1].trim();
      const url = videoMatch[2].trim();
      const resolved = resolveVideoEmbed(url);
      if (resolved) {
        blocks.push(
          <figure key={key++} className="paper-figure paper-figure--video">
            {resolved.kind === 'iframe' ? (
              <div className="paper-video-frame">
                <iframe
                  src={resolved.src}
                  title={caption || resolved.provider}
                  loading="lazy"
                  allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
                  allowFullScreen
                />
              </div>
            ) : (
              <video
                className="paper-video-native"
                src={resolved.src}
                controls
                playsInline
                preload="metadata"
              />
            )}
            {caption && <figcaption className="paper-figcaption">{caption}</figcaption>}
          </figure>
        );
      }
      i++;
      continue;
    }

    // 4. 富链接卡片 @link[标题 | 简介](url) 或 PDF 附件 @pdf[标题](url)
    const cardMatch = line.match(/^@(link|pdf)\[([^\]]+)\]\(([^)\s]+)\)$/);
    if (cardMatch) {
      const kind = cardMatch[1];
      const [cardTitle, cardDesc] = cardMatch[2].split('|').map((s) => s.trim());
      const href = cardMatch[3].trim();
      if (isSafeUrl(href)) {
        blocks.push(
          <a
            key={key++}
            className={`paper-card-link ${kind === 'pdf' ? 'is-pdf' : ''}`}
            href={href}
            target="_blank"
            rel="noreferrer noopener"
          >
            <div className="paper-card-link__main">
              <span className="paper-card-link__badge">
                {kind === 'pdf' ? 'PDF 附件' : domainOf(href)}
              </span>
              <strong className="paper-card-link__title">{cardTitle}</strong>
              {cardDesc && <span className="paper-card-link__desc">{cardDesc}</span>}
            </div>
            <span className="paper-card-link__arrow" aria-hidden>
              {kind === 'pdf' ? '↓' : '↗'}
            </span>
          </a>
        );
      }
      i++;
      continue;
    }

    // 5. 独立图片块 ![图注说明|宽度%](url) -> 带论文 Fig.N 编号与点击放大
    const imgMatch = line.match(/^!\[([^\]]*)\]\(([^)\s]+)\)$/);
    if (imgMatch && isSafeUrl(imgMatch[2])) {
      const rawAlt = imgMatch[1].trim();
      const src = imgMatch[2].trim();
      let caption = rawAlt;
      let widthStyle: string | undefined;
      const pipeIdx = rawAlt.lastIndexOf('|');
      if (pipeIdx !== -1) {
        const maybeWidth = rawAlt.slice(pipeIdx + 1).trim();
        if (/^\d{2,3}%$/.test(maybeWidth)) {
          caption = rawAlt.slice(0, pipeIdx).trim();
          widthStyle = maybeWidth;
        }
      }
      figureIdx++;
      blocks.push(
        <figure key={key++} className="paper-figure">
          <button
            type="button"
            className="paper-figure__zoom"
            style={widthStyle ? { width: widthStyle } : undefined}
            onClick={() => options.onZoomImage?.(src, caption || undefined)}
            title="点击放大查看"
          >
            <img src={src} alt={caption} loading="lazy" />
          </button>
          {caption && (
            <figcaption className="paper-figcaption">
              <strong>Fig. {figureIdx}</strong> — {caption}
            </figcaption>
          )}
        </figure>
      );
      i++;
      continue;
    }

    // 6. 学术三线表（GFM Pipe Table）
    if (line.includes('|') && i + 1 < bodyLines.length && isTableSeparator(bodyLines[i + 1])) {
      const headerCells = parseTableRow(line);
      const aligns = parseTableAligns(bodyLines[i + 1]);
      i += 2;
      const dataRows: string[][] = [];
      while (i < bodyLines.length && bodyLines[i].trim().includes('|')) {
        dataRows.push(parseTableRow(bodyLines[i]));
        i++;
      }
      blocks.push(
        <div key={key++} className="paper-table-wrap">
          <table className="paper-table">
            <thead>
              <tr>
                {headerCells.map((cell, ci) => (
                  <th key={ci} style={{ textAlign: aligns[ci] ?? 'left' }}>
                    {renderInline(cell)}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {dataRows.map((row, ri) => (
                <tr key={ri}>
                  {headerCells.map((_, ci) => (
                    <td key={ci} style={{ textAlign: aligns[ci] ?? 'left' }}>
                      {renderInline(row[ci] ?? '')}
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      );
      continue;
    }

    // 7. 分隔线 --- / ***
    if (/^(-{3,}|\*{3,}|_{3,})$/.test(line)) {
      blocks.push(<hr key={key++} className="paper-hr" />);
      i++;
      continue;
    }

    // 8. 标题 # / ## / ###（带目录锚点 ID）
    const headingMatch = line.match(/^(#{1,3})\s+(.+)$/);
    if (headingMatch) {
      const level = headingMatch[1].length as 1 | 2 | 3;
      const rawText = headingMatch[2].trim();
      headingIdx++;
      const hid = slugifyHeading(rawText.replace(/[*_`~]/g, ''), headingIdx, idPrefix);
      if (level === 1) {
        blocks.push(
          <h1 key={key++} id={hid} className="paper-heading">
            {renderInline(rawText)}
          </h1>
        );
      } else if (level === 2) {
        blocks.push(
          <h2 key={key++} id={hid} className="paper-heading">
            {renderInline(rawText)}
          </h2>
        );
      } else {
        blocks.push(
          <h3 key={key++} id={hid} className="paper-heading">
            {renderInline(rawText)}
          </h3>
        );
      }
      i++;
      continue;
    }

    // 9. 引用块 & 学术摘要/定理/提示框 > [!ABSTRACT]
    if (line.startsWith('>')) {
      const quoteLines: string[] = [];
      while (i < bodyLines.length && bodyLines[i].trim().startsWith('>')) {
        quoteLines.push(bodyLines[i].trim().replace(/^>\s?/, ''));
        i++;
      }
      const calloutMatch = quoteLines[0]?.match(/^\[!(ABSTRACT|THEOREM|NOTE|TIP|WARNING)\]$/i);
      if (calloutMatch) {
        const meta = CALLOUT_LABELS[calloutMatch[1].toUpperCase()];
        const contentLines = quoteLines.slice(1).filter((l) => l.length > 0);
        blocks.push(
          <aside key={key++} className={`paper-callout paper-callout--${meta.cls}`}>
            <div className="paper-callout__title">{meta.title}</div>
            <div className="paper-callout__body">
              {contentLines.map((cl, idx) => (
                <p key={idx}>{renderInline(cl)}</p>
              ))}
            </div>
          </aside>
        );
      } else {
        blocks.push(
          <blockquote key={key++}>{renderInline(quoteLines.join(' '))}</blockquote>
        );
      }
      continue;
    }

    // 10. 无序列表 / 任务列表
    if (line.startsWith('- ') || line.startsWith('* ')) {
      const items: Array<{ text: string; checked?: boolean }> = [];
      while (
        i < bodyLines.length &&
        (bodyLines[i].trim().startsWith('- ') || bodyLines[i].trim().startsWith('* '))
      ) {
        const content = bodyLines[i].trim().slice(2);
        const task = content.match(/^\[( |x|X)\]\s+(.*)$/);
        if (task) {
          items.push({ text: task[2], checked: task[1].toLowerCase() === 'x' });
        } else {
          items.push({ text: content });
        }
        i++;
      }
      const isTaskList = items.some((it) => it.checked !== undefined);
      blocks.push(
        <ul key={key++} className={isTaskList ? 'paper-task-list' : undefined}>
          {items.map((item, idx) => (
            <li key={idx}>
              {item.checked !== undefined && (
                <input
                  type="checkbox"
                  checked={item.checked}
                  readOnly
                  className="paper-task-check"
                />
              )}
              <span>{renderInline(item.text)}</span>
            </li>
          ))}
        </ul>
      );
      continue;
    }

    // 11. 有序列表
    if (/^\d+\.\s+/.test(line)) {
      const items: string[] = [];
      while (i < bodyLines.length && /^\d+\.\s+/.test(bodyLines[i].trim())) {
        items.push(bodyLines[i].trim().replace(/^\d+\.\s+/, ''));
        i++;
      }
      blocks.push(
        <ol key={key++}>
          {items.map((item, idx) => (
            <li key={idx}>{renderInline(item)}</li>
          ))}
        </ol>
      );
      continue;
    }

    // 12. 普通段落
    const paraLines: string[] = [];
    while (
      i < bodyLines.length &&
      bodyLines[i].trim() !== '' &&
      !bodyLines[i].trim().startsWith('#') &&
      !bodyLines[i].trim().startsWith('>') &&
      !bodyLines[i].trim().startsWith('```') &&
      !bodyLines[i].trim().startsWith(':::') &&
      !bodyLines[i].trim().startsWith('$$') &&
      !bodyLines[i].trim().startsWith('- ') &&
      !bodyLines[i].trim().startsWith('* ') &&
      !/^\d+\.\s+/.test(bodyLines[i].trim()) &&
      !/^!\[[^\]]*\]\([^)\s]+\)$/.test(bodyLines[i].trim()) &&
      !/^@(video|link|pdf)\[[^\]]*\]\([^)\s]+\)$/.test(bodyLines[i].trim()) &&
      !/^(-{3,}|\*{3,}|_{3,})$/.test(bodyLines[i].trim())
    ) {
      paraLines.push(bodyLines[i].trim());
      i++;
    }
    blocks.push(<p key={key++}>{renderInline(paraLines.join(' '))}</p>);
  }

  // 文末自动渲染「注释与参考文献」区域（仅当正文引用了脚注或存在脚注定义时）
  for (const fnId of footnoteDefs.keys()) {
    if (!citedFootnotes.includes(fnId)) citedFootnotes.push(fnId);
  }
  if (citedFootnotes.length > 0) {
    blocks.push(
      <section key={key++} className="paper-footnotes" aria-label="Footnotes and references">
        <h3 className="paper-footnotes__title">REFERENCES &amp; NOTES · 注释与参考文献</h3>
        <ol className="paper-footnotes__list">
          {citedFootnotes.map((fnId, idx) => {
            const num = idx + 1;
            const text = footnoteDefs.get(fnId) ?? '';
            return (
              <li key={fnId} id={`${idPrefix}fn-${num}`}>
                <span className="paper-footnotes__text">{renderInline(text)}</span>{' '}
                <a
                  className="paper-footnotes__back"
                  href={`#${idPrefix}fnref-${num}`}
                  onClick={(e) => {
                    e.preventDefault();
                    document
                      .getElementById(`${idPrefix}fnref-${num}`)
                      ?.scrollIntoView({ behavior: 'smooth', block: 'center' });
                  }}
                  title="返回正文引用位置"
                >
                  ↩
                </a>
              </li>
            );
          })}
        </ol>
      </section>
    );
  }

  return blocks;
}
