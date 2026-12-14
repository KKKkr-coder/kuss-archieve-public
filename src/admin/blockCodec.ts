import { normalizeLayoutConfig, type LayoutConfig } from '../lib/layoutTypes';

export type CalloutKind = 'ABSTRACT' | 'THEOREM' | 'NOTE' | 'TIP' | 'WARNING';

export type EditorBlock =
  | { id: string; type: 'heading'; level: 1 | 2 | 3; text: string }
  | { id: string; type: 'paragraph'; text: string }
  | { id: string; type: 'image'; url: string; caption: string; width: number }
  | { id: string; type: 'video'; url: string; caption: string }
  | { id: string; type: 'layout'; config: LayoutConfig }
  | { id: string; type: 'link'; url: string; title: string; desc: string }
  | { id: string; type: 'pdf'; url: string; title: string }
  | { id: string; type: 'math'; expr: string }
  | { id: string; type: 'table'; headers: string[]; rows: string[][] }
  | { id: string; type: 'callout'; kind: CalloutKind; text: string }
  | { id: string; type: 'quote'; text: string }
  | { id: string; type: 'code'; lang: string; code: string }
  | { id: string; type: 'list'; ordered: boolean; text: string }
  | { id: string; type: 'footnote'; fnId: string; text: string }
  | { id: string; type: 'divider' };

export function newBlockId(): string {
  return `blk-${Math.random().toString(36).slice(2, 10)}`;
}

function parseTableRow(line: string): string[] {
  let s = line.trim();
  if (s.startsWith('|')) s = s.slice(1);
  if (s.endsWith('|')) s = s.slice(0, -1);
  return s.split('|').map((c) => c.trim());
}

function isTableSeparator(line: string): boolean {
  const t = line.trim();
  if (!t.includes('|')) return false;
  const cells = parseTableRow(t);
  return cells.length > 0 && cells.every((c) => /^:?-{2,}:?$/.test(c));
}

/** 将 Markdown 文本无损拆解为可拖拽积木块 */
export function markdownToBlocks(md: string): EditorBlock[] {
  const lines = md.replace(/\r\n/g, '\n').split('\n');
  const blocks: EditorBlock[] = [];
  let i = 0;

  while (i < lines.length) {
    const raw = lines[i];
    const line = raw.trim();

    if (!line) {
      i++;
      continue;
    }

    // 0. 多图/视频拼版块 :::layout ... :::
    if (line === ':::layout') {
      const jsonLines: string[] = [];
      i++;
      while (i < lines.length && lines[i].trim() !== ':::') {
        jsonLines.push(lines[i]);
        i++;
      }
      if (i < lines.length) i++;
      try {
        const cfg = normalizeLayoutConfig(JSON.parse(jsonLines.join('\n')));
        if (cfg) {
          blocks.push({ id: newBlockId(), type: 'layout', config: cfg });
        }
      } catch {
        // 忽略非法 JSON
      }
      continue;
    }

    // 1. 围栏代码块
    if (line.startsWith('```')) {
      const lang = line.slice(3).trim();
      const codeLines: string[] = [];
      i++;
      while (i < lines.length && !lines[i].trim().startsWith('```')) {
        codeLines.push(lines[i]);
        i++;
      }
      if (i < lines.length) i++;
      blocks.push({ id: newBlockId(), type: 'code', lang, code: codeLines.join('\n') });
      continue;
    }

    // 2. 块级数学公式 $$...$$
    if (line.startsWith('$$')) {
      let expr = '';
      if (line.length > 4 && line.endsWith('$$')) {
        expr = line.slice(2, -2).trim();
        i++;
      } else {
        const mathLines: string[] = [];
        const rest = line.slice(2).trim();
        if (rest) mathLines.push(rest);
        i++;
        while (i < lines.length && !lines[i].trim().endsWith('$$')) {
          mathLines.push(lines[i]);
          i++;
        }
        if (i < lines.length) {
          const closing = lines[i].trim().slice(0, -2).trim();
          if (closing) mathLines.push(closing);
          i++;
        }
        expr = mathLines.join('\n').trim();
      }
      blocks.push({ id: newBlockId(), type: 'math', expr });
      continue;
    }

    // 3. 视频块 @video[标题](url)
    const videoMatch = line.match(/^@video\[([^\]]*)\]\(([^)\s]+)\)$/);
    if (videoMatch) {
      blocks.push({
        id: newBlockId(),
        type: 'video',
        caption: videoMatch[1].trim(),
        url: videoMatch[2].trim(),
      });
      i++;
      continue;
    }

    // 4. 链接卡片 @link[标题 | 简介](url)
    const linkMatch = line.match(/^@link\[([^\]]+)\]\(([^)\s]+)\)$/);
    if (linkMatch) {
      const [title, desc = ''] = linkMatch[1].split('|').map((s) => s.trim());
      blocks.push({
        id: newBlockId(),
        type: 'link',
        title,
        desc,
        url: linkMatch[2].trim(),
      });
      i++;
      continue;
    }

    // 5. PDF 附件 @pdf[标题](url)
    const pdfMatch = line.match(/^@pdf\[([^\]]+)\]\(([^)\s]+)\)$/);
    if (pdfMatch) {
      blocks.push({
        id: newBlockId(),
        type: 'pdf',
        title: pdfMatch[1].trim(),
        url: pdfMatch[2].trim(),
      });
      i++;
      continue;
    }

    // 6. 图片块 ![图注|宽度%](url)
    const imgMatch = line.match(/^!\[([^\]]*)\]\(([^)\s]+)\)$/);
    if (imgMatch) {
      const rawAlt = imgMatch[1].trim();
      const url = imgMatch[2].trim();
      let caption = rawAlt;
      let width = 100;
      const pipeIdx = rawAlt.lastIndexOf('|');
      if (pipeIdx !== -1) {
        const maybeW = rawAlt.slice(pipeIdx + 1).trim();
        const wm = maybeW.match(/^(\d{2,3})%$/);
        if (wm) {
          caption = rawAlt.slice(0, pipeIdx).trim();
          width = Math.max(30, Math.min(100, Number(wm[1])));
        }
      }
      blocks.push({ id: newBlockId(), type: 'image', url, caption, width });
      i++;
      continue;
    }

    // 7. 表格块
    if (line.includes('|') && i + 1 < lines.length && isTableSeparator(lines[i + 1])) {
      const headers = parseTableRow(line);
      i += 2;
      const rows: string[][] = [];
      while (i < lines.length && lines[i].trim().includes('|')) {
        const r = parseTableRow(lines[i]);
        while (r.length < headers.length) r.push('');
        rows.push(r.slice(0, headers.length));
        i++;
      }
      blocks.push({ id: newBlockId(), type: 'table', headers, rows });
      continue;
    }

    // 8. 脚注定义 [^1]: ...
    const fnMatch = line.match(/^\[\^([^\]]+)\]:\s*(.*)$/);
    if (fnMatch) {
      const parts = [fnMatch[2].trim()];
      while (i + 1 < lines.length && /^\s{2,}\S/.test(lines[i + 1])) {
        i++;
        parts.push(lines[i].trim());
      }
      blocks.push({
        id: newBlockId(),
        type: 'footnote',
        fnId: fnMatch[1].trim(),
        text: parts.join(' '),
      });
      i++;
      continue;
    }

    // 9. 分隔线
    if (/^(-{3,}|\*{3,}|_{3,})$/.test(line)) {
      blocks.push({ id: newBlockId(), type: 'divider' });
      i++;
      continue;
    }

    // 10. 标题
    const hMatch = line.match(/^(#{1,3})\s+(.+)$/);
    if (hMatch) {
      blocks.push({
        id: newBlockId(),
        type: 'heading',
        level: hMatch[1].length as 1 | 2 | 3,
        text: hMatch[2].trim(),
      });
      i++;
      continue;
    }

    // 11. 引用 / 摘要框
    if (line.startsWith('>')) {
      const qLines: string[] = [];
      while (i < lines.length && lines[i].trim().startsWith('>')) {
        qLines.push(lines[i].trim().replace(/^>\s?/, ''));
        i++;
      }
      const cMatch = qLines[0]?.match(/^\[!(ABSTRACT|THEOREM|NOTE|TIP|WARNING)\]$/i);
      if (cMatch) {
        blocks.push({
          id: newBlockId(),
          type: 'callout',
          kind: cMatch[1].toUpperCase() as CalloutKind,
          text: qLines.slice(1).join('\n').trim(),
        });
      } else {
        blocks.push({
          id: newBlockId(),
          type: 'quote',
          text: qLines.join('\n').trim(),
        });
      }
      continue;
    }

    // 12. 列表（无序 / 有序）
    if (line.startsWith('- ') || line.startsWith('* ')) {
      const items: string[] = [];
      while (
        i < lines.length &&
        (lines[i].trim().startsWith('- ') || lines[i].trim().startsWith('* '))
      ) {
        items.push(lines[i].trim().slice(2));
        i++;
      }
      blocks.push({ id: newBlockId(), type: 'list', ordered: false, text: items.join('\n') });
      continue;
    }
    if (/^\d+\.\s+/.test(line)) {
      const items: string[] = [];
      while (i < lines.length && /^\d+\.\s+/.test(lines[i].trim())) {
        items.push(lines[i].trim().replace(/^\d+\.\s+/, ''));
        i++;
      }
      blocks.push({ id: newBlockId(), type: 'list', ordered: true, text: items.join('\n') });
      continue;
    }

    // 13. 普通段落
    const pLines: string[] = [];
    while (
      i < lines.length &&
      lines[i].trim() !== '' &&
      !lines[i].trim().startsWith('#') &&
      !lines[i].trim().startsWith('>') &&
      !lines[i].trim().startsWith('```') &&
      !lines[i].trim().startsWith(':::') &&
      !lines[i].trim().startsWith('$$') &&
      !lines[i].trim().startsWith('- ') &&
      !lines[i].trim().startsWith('* ') &&
      !/^\d+\.\s+/.test(lines[i].trim()) &&
      !/^!\[[^\]]*\]\([^)\s]+\)$/.test(lines[i].trim()) &&
      !/^@(video|link|pdf)\[[^\]]*\]\([^)\s]+\)$/.test(lines[i].trim()) &&
      !/^\[\^[^\]]+\]:/.test(lines[i].trim()) &&
      !/^(-{3,}|\*{3,}|_{3,})$/.test(lines[i].trim())
    ) {
      pLines.push(lines[i].trim());
      i++;
    }
    blocks.push({ id: newBlockId(), type: 'paragraph', text: pLines.join('\n') });
  }

  return blocks;
}

/** 将积木块数组序列化回标准 Markdown */
export function blocksToMarkdown(blocks: EditorBlock[]): string {
  const parts: string[] = [];

  for (const b of blocks) {
    switch (b.type) {
      case 'heading':
        parts.push(`${'#'.repeat(b.level)} ${b.text.trim()}`);
        break;
      case 'paragraph':
        if (b.text.trim()) parts.push(b.text.trim());
        break;
      case 'image': {
        const cap = b.caption.trim();
        const alt = b.width < 100 ? `${cap}|${b.width}%` : cap;
        if (b.url.trim()) parts.push(`![${alt}](${b.url.trim()})`);
        break;
      }
      case 'video':
        if (b.url.trim()) parts.push(`@video[${b.caption.trim()}](${b.url.trim()})`);
        break;
      case 'layout':
        parts.push(`:::layout\n${JSON.stringify(b.config, null, 2)}\n:::`);
        break;
      case 'link': {
        if (!b.url.trim()) break;
        const label = b.desc.trim() ? `${b.title.trim() || b.url.trim()} | ${b.desc.trim()}` : (b.title.trim() || b.url.trim());
        parts.push(`@link[${label}](${b.url.trim()})`);
        break;
      }
      case 'pdf':
        if (b.url.trim()) parts.push(`@pdf[${b.title.trim() || 'PDF 附件'}](${b.url.trim()})`);
        break;
      case 'math':
        if (b.expr.trim()) parts.push(`$$\n${b.expr.trim()}\n$$`);
        break;
      case 'table': {
        const cols = Math.max(1, b.headers.length);
        const hdr = b.headers.map((h) => h.replace(/\|/g, '\\|')).join(' | ');
        const sep = Array.from({ length: cols }, () => '---').join(' | ');
        const rows = b.rows.map((r) =>
          Array.from({ length: cols }, (_, ci) => (r[ci] ?? '').replace(/\|/g, '\\|')).join(' | ')
        );
        parts.push([`| ${hdr} |`, `| ${sep} |`, ...rows.map((r) => `| ${r} |`)].join('\n'));
        break;
      }
      case 'callout': {
        const bodyLines = b.text
          .split('\n')
          .map((l) => `> ${l}`)
          .join('\n');
        parts.push(`> [!${b.kind}]\n${bodyLines}`);
        break;
      }
      case 'quote': {
        const bodyLines = b.text
          .split('\n')
          .map((l) => `> ${l}`)
          .join('\n');
        if (b.text.trim()) parts.push(bodyLines);
        break;
      }
      case 'code':
        parts.push(`\`\`\`${b.lang.trim()}\n${b.code}\n\`\`\``);
        break;
      case 'list': {
        const items = b.text
          .split('\n')
          .map((l) => l.trim())
          .filter(Boolean);
        if (items.length > 0) {
          parts.push(
            items
              .map((item, idx) => (b.ordered ? `${idx + 1}. ${item}` : `- ${item}`))
              .join('\n')
          );
        }
        break;
      }
      case 'footnote':
        if (b.fnId.trim()) parts.push(`[^${b.fnId.trim()}]: ${b.text.trim()}`);
        break;
      case 'divider':
        parts.push('---');
        break;
    }
  }

  return parts.join('\n\n');
}

/** 根据拖入的 URL 自动判断应创建的块类型（视频 / 图片 / PDF / 富链接卡片） */
export function blockFromDroppedUrl(rawUrl: string, fallbackTitle?: string): EditorBlock | null {
  const url = rawUrl.trim();
  if (!/^https?:\/\/|^\/media\//i.test(url)) return null;

  if (
    /(?:youtube\.com\/(?:watch\?v=|embed\/|shorts\/)|youtu\.be\/|bilibili\.com\/video\/BV)/i.test(
      url
    ) ||
    /\.(mp4|webm|mov|m4v)(\?.*)?$/i.test(url)
  ) {
    return {
      id: newBlockId(),
      type: 'video',
      url,
      caption: fallbackTitle || '嵌入视频',
    };
  }

  if (/\.(jpe?g|png|webp|gif|avif)(\?.*)?$/i.test(url)) {
    return {
      id: newBlockId(),
      type: 'image',
      url,
      caption: fallbackTitle || '',
      width: 100,
    };
  }

  if (/\.pdf(\?.*)?$/i.test(url)) {
    return {
      id: newBlockId(),
      type: 'pdf',
      url,
      title: fallbackTitle || url.split('/').pop() || 'PDF 论文附件',
    };
  }

  let hostTitle = fallbackTitle || url;
  try {
    hostTitle = fallbackTitle || new URL(url).hostname.replace(/^www\./, '');
  } catch {
    // 忽略解析异常
  }
  return {
    id: newBlockId(),
    type: 'link',
    url,
    title: hostTitle,
    desc: '',
  };
}
