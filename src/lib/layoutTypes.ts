import type { CSSProperties } from 'react';

export type LayoutPreset =
  | 'row-2'
  | 'row-3'
  | 'top2-bottom1'
  | 'top1-bottom2'
  | 'grid-2x2'
  | 'side3-left-hero-right'
  | 'hero-left-side3-right'
  | 'free-grid';

export type LayoutCellKind = 'image' | 'video' | 'note';
export type LayoutFit = 'cover' | 'contain';
export type LayoutAspect = 'auto' | '16/9' | '4/3' | '1/1' | '3/4';

export interface LayoutCellItem {
  id: string;
  kind: LayoutCellKind;
  url: string;
  caption: string;
  text?: string; // 当 kind === 'note' 时的简短注释/数据卡正文
  colSpan: number;
  rowSpan: number;
}

export interface LayoutConfig {
  preset: LayoutPreset;
  cols: number;       // 自由网格总列数（1..6）
  sideRatio: number;  // 双栏 / 侧边参考栏宽度百分比（20..70）
  gap: number;        // 格子间距 px（4..28）
  fit: LayoutFit;     // cover 整齐铺满 / contain 论文原图不裁切
  aspect: LayoutAspect;
  subLabels: boolean; // 是否自动显示 (a) (b) (c) 论文子图编号
  caption: string;    // 整组拼版的统一图注（Fig. N — ...）
  items: LayoutCellItem[];
}

export interface LayoutPresetDef {
  id: LayoutPreset;
  name: string;
  shortDesc: string;
  defaultCount: number;
  defaultCols: number;
  defaultSideRatio: number;
  defaultFit: LayoutFit;
  defaultAspect: LayoutAspect;
}

export const LAYOUT_PRESETS: LayoutPresetDef[] = [
  {
    id: 'row-2',
    name: '双图对照',
    shortDesc: '左右两栏并排，可调比例',
    defaultCount: 2,
    defaultCols: 2,
    defaultSideRatio: 50,
    defaultFit: 'cover',
    defaultAspect: '4/3',
  },
  {
    id: 'row-3',
    name: '三图横排',
    shortDesc: '一排三列等宽对照',
    defaultCount: 3,
    defaultCols: 3,
    defaultSideRatio: 33,
    defaultFit: 'cover',
    defaultAspect: '4/3',
  },
  {
    id: 'top2-bottom1',
    name: '上二下一',
    shortDesc: '上排两张横排 + 第二排宽幅大图',
    defaultCount: 3,
    defaultCols: 2,
    defaultSideRatio: 50,
    defaultFit: 'cover',
    defaultAspect: 'auto',
  },
  {
    id: 'top1-bottom2',
    name: '上一下二',
    shortDesc: '顶部宽幅主图 + 下方两张细节',
    defaultCount: 3,
    defaultCols: 2,
    defaultSideRatio: 50,
    defaultFit: 'cover',
    defaultAspect: 'auto',
  },
  {
    id: 'grid-2x2',
    name: '四图 2×2',
    shortDesc: '经典论文 (a)(b)(c)(d) 四格实验对比',
    defaultCount: 4,
    defaultCols: 2,
    defaultSideRatio: 50,
    defaultFit: 'cover',
    defaultAspect: '4/3',
  },
  {
    id: 'side3-left-hero-right',
    name: '左三小图 + 右大图',
    shortDesc: '左侧纵排参考小图，右侧展开大图/视频',
    defaultCount: 4,
    defaultCols: 3,
    defaultSideRatio: 28,
    defaultFit: 'cover',
    defaultAspect: 'auto',
  },
  {
    id: 'hero-left-side3-right',
    name: '左大图 + 右三小图',
    shortDesc: '左侧主图/视频，右侧纵排参考小图',
    defaultCount: 4,
    defaultCols: 3,
    defaultSideRatio: 28,
    defaultFit: 'cover',
    defaultAspect: 'auto',
  },
  {
    id: 'free-grid',
    name: '自由网格',
    shortDesc: '自定义总列数 + 每格独立跨列/跨行',
    defaultCount: 4,
    defaultCols: 4,
    defaultSideRatio: 50,
    defaultFit: 'cover',
    defaultAspect: 'auto',
  },
];

export function newCellId(): string {
  return `cell-${Math.random().toString(36).slice(2, 9)}`;
}

export function createEmptyCell(colSpan = 1, rowSpan = 1): LayoutCellItem {
  return {
    id: newCellId(),
    kind: 'image',
    url: '',
    caption: '',
    colSpan,
    rowSpan,
  };
}

/** 根据模板创建或无损迁移已导入的子项 */
export function applyPreset(
  preset: LayoutPreset,
  prev?: Partial<LayoutConfig>
): LayoutConfig {
  const def = LAYOUT_PRESETS.find((p) => p.id === preset) ?? LAYOUT_PRESETS[0];
  const existing = (prev?.items ?? []).map((it) => ({ ...it }));

  // 补齐至少该模板的默认格数（已有非空媒体绝不丢弃）
  while (existing.length < def.defaultCount) {
    existing.push(createEmptyCell(1, 1));
  }

  // 为每个模板配置初始跨列/跨行，之后用户仍可逐格微调
  const items = existing.map((it, idx) => {
    let colSpan = 1;
    let rowSpan = 1;
    if (preset === 'top2-bottom1') {
      colSpan = idx === 2 ? 2 : 1;
    } else if (preset === 'top1-bottom2') {
      colSpan = idx === 0 ? 2 : 1;
    } else if (preset === 'free-grid') {
      colSpan = Math.max(1, Math.min(4, it.colSpan || 1));
      rowSpan = Math.max(1, Math.min(3, it.rowSpan || 1));
    }
    return { ...it, colSpan, rowSpan };
  });

  return {
    preset,
    cols: def.defaultCols,
    sideRatio: def.defaultSideRatio,
    gap: prev?.gap ?? 12,
    fit: prev?.fit ?? def.defaultFit,
    aspect: def.defaultAspect,
    subLabels: prev?.subLabels ?? (preset === 'grid-2x2' || preset === 'row-3' || preset === 'side3-left-hero-right'),
    caption: prev?.caption ?? '',
    items,
  };
}

/** 校验并补全从 Markdown :::layout 解析出来的配置 */
export function normalizeLayoutConfig(raw: unknown): LayoutConfig | null {
  if (!raw || typeof raw !== 'object') return null;
  const obj = raw as Partial<LayoutConfig>;
  const validPreset = LAYOUT_PRESETS.some((p) => p.id === obj.preset)
    ? (obj.preset as LayoutPreset)
    : 'row-2';

  const items: LayoutCellItem[] = Array.isArray(obj.items)
    ? obj.items.map((it) => ({
        id: typeof it?.id === 'string' && it.id ? it.id : newCellId(),
        kind: it?.kind === 'video' || it?.kind === 'note' ? it.kind : 'image',
        url: typeof it?.url === 'string' ? it.url : '',
        caption: typeof it?.caption === 'string' ? it.caption : '',
        text: typeof it?.text === 'string' ? it.text : undefined,
        colSpan: Math.max(1, Math.min(6, Number(it?.colSpan) || 1)),
        rowSpan: Math.max(1, Math.min(4, Number(it?.rowSpan) || 1)),
      }))
    : [];

  return {
    preset: validPreset,
    cols: Math.max(1, Math.min(6, Number(obj.cols) || 2)),
    sideRatio: Math.max(20, Math.min(70, Number(obj.sideRatio) || 50)),
    gap: Math.max(4, Math.min(28, Number(obj.gap) || 12)),
    fit: obj.fit === 'contain' ? 'contain' : 'cover',
    aspect:
      obj.aspect === '16/9' || obj.aspect === '4/3' || obj.aspect === '1/1' || obj.aspect === '3/4'
        ? obj.aspect
        : 'auto',
    subLabels: Boolean(obj.subLabels),
    caption: typeof obj.caption === 'string' ? obj.caption : '',
    items,
  };
}

/**
 * 统一的 CSS Grid 计算引擎（前台阅读器与后台编辑器共用，保证所见即所得）：
 * 返回容器 style 与每个子项的 placement style。
 */
export function computeLayoutGrid(config: LayoutConfig): {
  containerStyle: CSSProperties;
  itemStyles: CSSProperties[];
} {
  const n = Math.max(1, config.items.length);
  const gap = `${config.gap}px`;
  const ratio = Math.max(20, Math.min(70, config.sideRatio));

  if (config.preset === 'row-2') {
    return {
      containerStyle: {
        gridTemplateColumns: `${ratio}fr ${100 - ratio}fr`,
        gap,
      },
      itemStyles: config.items.map((it) => ({
        gridColumn: it.colSpan > 1 ? `span ${Math.min(it.colSpan, 2)}` : undefined,
        gridRow: it.rowSpan > 1 ? `span ${it.rowSpan}` : undefined,
      })),
    };
  }

  if (config.preset === 'row-3') {
    return {
      containerStyle: {
        gridTemplateColumns: 'repeat(3, minmax(0, 1fr))',
        gap,
      },
      itemStyles: config.items.map((it) => ({
        gridColumn: it.colSpan > 1 ? `span ${Math.min(it.colSpan, 3)}` : undefined,
        gridRow: it.rowSpan > 1 ? `span ${it.rowSpan}` : undefined,
      })),
    };
  }

  if (config.preset === 'top2-bottom1' || config.preset === 'top1-bottom2' || config.preset === 'grid-2x2') {
    return {
      containerStyle: {
        gridTemplateColumns: 'repeat(2, minmax(0, 1fr))',
        gap,
      },
      itemStyles: config.items.map((it) => ({
        gridColumn: `span ${Math.min(Math.max(1, it.colSpan), 2)}`,
        gridRow: it.rowSpan > 1 ? `span ${it.rowSpan}` : undefined,
      })),
    };
  }

  // 左三小图（或 N-1 张参考小图）+ 右侧一张大图/视频
  if (config.preset === 'side3-left-hero-right') {
    const sideCount = Math.max(1, n - 1);
    return {
      containerStyle: {
        gridTemplateColumns: `${ratio}% minmax(0, 1fr)`,
        gridTemplateRows: `repeat(${sideCount}, minmax(84px, 1fr))`,
        gap,
      },
      itemStyles: config.items.map((_, idx) =>
        idx === n - 1
          ? { gridColumn: '2', gridRow: `1 / span ${sideCount}` }
          : { gridColumn: '1', gridRow: String(idx + 1) }
      ),
    };
  }

  // 左侧一张大图/视频 + 右侧三张参考小图
  if (config.preset === 'hero-left-side3-right') {
    const sideCount = Math.max(1, n - 1);
    return {
      containerStyle: {
        gridTemplateColumns: `minmax(0, 1fr) ${ratio}%`,
        gridTemplateRows: `repeat(${sideCount}, minmax(84px, 1fr))`,
        gap,
      },
      itemStyles: config.items.map((_, idx) =>
        idx === 0
          ? { gridColumn: '1', gridRow: `1 / span ${sideCount}` }
          : { gridColumn: '2', gridRow: String(idx) }
      ),
    };
  }

  // free-grid：完全自由网格（可调总列数 + 每格自由跨列跨行）
  const cols = Math.max(1, Math.min(6, config.cols));
  return {
    containerStyle: {
      gridTemplateColumns: `repeat(${cols}, minmax(0, 1fr))`,
      gap,
    },
    itemStyles: config.items.map((it) => ({
      gridColumn: `span ${Math.min(Math.max(1, it.colSpan), cols)}`,
      gridRow: it.rowSpan > 1 ? `span ${it.rowSpan}` : undefined,
    })),
  };
}

/** 生成学术子图编号 (a), (b), (c)... */
export function subFigureLabel(index: number): string {
  const letters = 'abcdefghijklmnopqrstuvwxyz';
  if (index < letters.length) return `(${letters[index]})`;
  return `(${index + 1})`;
}
