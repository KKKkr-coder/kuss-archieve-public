import { Hono } from 'hono';
import type { CoverArtKind, PostItem, SectionItem, SiteSettings } from '../src/lib/types';
import { requireAccessAdmin, type AdminVariables } from './auth';

type SettingsRow = { data: string; updated_at: string };
type SectionRow = {
  id: string;
  slug: string;
  title: string;
  subtitle: string;
  description: string;
  vol: number;
  sort_order: number;
  since: string;
  art: string;
  cover_image_url: string | null;
  paper: string;
  ink: string;
  accent: string;
  accent2: string | null;
  status: 'published' | 'draft';
};
type PostRow = {
  id: string;
  slug: string;
  section_id: string;
  title: string;
  kicker: string | null;
  date: string;
  excerpt: string;
  cover_image_url: string | null;
  preview_page_1: string;
  preview_page_2: string;
  body_markdown: string;
  tags: string | null;
  views: number;
  likes: number;
  status: 'published' | 'draft';
};

const VALID_ARTS: Set<string> = new Set([
  'mountain',
  'orbit',
  'waves',
  'leaf',
  'arches',
  'sun',
  'grid',
  'moon',
]);

const ALLOWED_MEDIA_MIMES: Record<string, { ext: string; maxBytes: number }> = {
  'image/jpeg': { ext: 'jpg', maxBytes: 15 * 1024 * 1024 },
  'image/png': { ext: 'png', maxBytes: 15 * 1024 * 1024 },
  'image/webp': { ext: 'webp', maxBytes: 15 * 1024 * 1024 },
  'image/gif': { ext: 'gif', maxBytes: 15 * 1024 * 1024 },
  'image/avif': { ext: 'avif', maxBytes: 15 * 1024 * 1024 },
  'video/mp4': { ext: 'mp4', maxBytes: 80 * 1024 * 1024 },
  'video/webm': { ext: 'webm', maxBytes: 80 * 1024 * 1024 },
  'video/quicktime': { ext: 'mov', maxBytes: 80 * 1024 * 1024 },
  'application/pdf': { ext: 'pdf', maxBytes: 30 * 1024 * 1024 },
};

function normalizeTags(raw: unknown): string[] {
  if (!Array.isArray(raw)) return [];
  const seen = new Set<string>();
  const out: string[] = [];
  for (const item of raw) {
    if (typeof item !== 'string') continue;
    const t = item.trim().slice(0, 32);
    if (t && !seen.has(t)) {
      seen.add(t);
      out.push(t);
    }
  }
  return out.slice(0, 12);
}

function sanitizeSlug(raw: string): string {
  const cleaned = raw
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9-]+/g, '-')
    .replace(/^-+|-+$/g, '');
  return cleaned || `item-${crypto.randomUUID().slice(0, 8)}`;
}

function mapSection(row: SectionRow): SectionItem {
  return {
    id: row.id,
    slug: row.slug,
    title: row.title,
    subtitle: row.subtitle,
    description: row.description,
    vol: row.vol,
    order: row.sort_order,
    since: row.since,
    art: (VALID_ARTS.has(row.art) ? row.art : 'orbit') as CoverArtKind,
    coverImageUrl: row.cover_image_url ?? undefined,
    paper: row.paper,
    ink: row.ink,
    accent: row.accent,
    accent2: row.accent2 ?? undefined,
    status: row.status,
  };
}

function mapPost(row: PostRow): PostItem {
  let tags: string[] = [];
  try {
    const parsed = row.tags ? JSON.parse(row.tags) : [];
    if (Array.isArray(parsed)) tags = parsed.filter((x): x is string => typeof x === 'string');
  } catch {
    tags = [];
  }
  return {
    id: row.id,
    slug: row.slug,
    sectionId: row.section_id,
    title: row.title,
    kicker: row.kicker ?? undefined,
    date: row.date,
    excerpt: row.excerpt,
    coverImageUrl: row.cover_image_url ?? undefined,
    previewPages: [row.preview_page_1 ?? '', row.preview_page_2 ?? ''],
    bodyMarkdown: row.body_markdown,
    tags,
    views: Number(row.views ?? 0),
    likes: Number(row.likes ?? 0),
    status: row.status,
  };
}

export const adminApp = new Hono<{ Bindings: Env; Variables: AdminVariables }>();

// 所有后台接口一律经过 Cloudflare Access JWT + 邮箱白名单校验
adminApp.use('*', requireAccessAdmin);

// 1. 后台初始化数据（含草稿栏目、草稿文章、媒体列表）
adminApp.get('/bootstrap', async (c) => {
  const [settingsRes, sectionsRes, postsRes] = await c.env.DB.batch([
    c.env.DB.prepare('SELECT data, updated_at FROM site_settings WHERE id = 1 LIMIT 1'),
    c.env.DB.prepare(
      `SELECT id, slug, title, subtitle, description, vol, sort_order, since, art,
              cover_image_url, paper, ink, accent, accent2, status
       FROM sections
       ORDER BY sort_order ASC, vol ASC`
    ),
    c.env.DB.prepare(
      `SELECT id, slug, section_id, title, kicker, date, excerpt, cover_image_url,
              preview_page_1, preview_page_2, body_markdown, tags, views, likes, status
       FROM posts
       ORDER BY date DESC, created_at DESC`
    ),
  ]);

  const settingsRow = (settingsRes.results as SettingsRow[])[0];
  const settings = settingsRow ? (JSON.parse(settingsRow.data) as SiteSettings) : null;
  const sections = (sectionsRes.results as SectionRow[]).map(mapSection);
  const posts = (postsRes.results as PostRow[]).map(mapPost);

  const mediaList = await c.env.MEDIA.list({ limit: 200 });
  const media = mediaList.objects
    .sort((a, b) => b.uploaded.getTime() - a.uploaded.getTime())
    .map((obj) => ({
      key: obj.key,
      url: `/media/${obj.key}`,
      size: obj.size,
      uploaded: obj.uploaded.toISOString(),
      contentType: obj.httpMetadata?.contentType ?? 'application/octet-stream',
    }));

  return c.json({
    adminEmail: c.get('adminEmail'),
    settings,
    sections,
    posts,
    media,
  });
});

// 2. 更新全站文字、背景、配色、导航、About 信息
adminApp.put('/settings', async (c) => {
  const body = (await c.req.json()) as SiteSettings;
  if (!body || typeof body !== 'object' || !body.siteName || !body.nav || !body.theme || !body.about) {
    return c.json({ error: 'Invalid settings payload' }, 400);
  }

  await c.env.DB.prepare(
    `INSERT INTO site_settings (id, data, updated_at)
     VALUES (1, ?, datetime('now'))
     ON CONFLICT(id) DO UPDATE SET data = excluded.data, updated_at = datetime('now')`
  )
    .bind(JSON.stringify(body))
    .run();

  console.log(JSON.stringify({ event: 'admin_settings_updated', by: c.get('adminEmail') }));
  return c.json({ ok: true, settings: body });
});

// 3. 杂志栏目 CRUD
adminApp.post('/sections', async (c) => {
  const body = (await c.req.json()) as Partial<SectionItem>;
  const title = (body.title ?? '').trim();
  if (!title) return c.json({ error: 'Section title is required' }, 400);

  const id = `sec-${crypto.randomUUID().slice(0, 8)}`;
  const slug = sanitizeSlug(body.slug || title);
  const subtitle = (body.subtitle ?? '').trim();
  const description = (body.description ?? '').trim();
  const vol = Number.isFinite(body.vol) ? Number(body.vol) : 1;
  const order = Number.isFinite(body.order) ? Number(body.order) : 99;
  const since = (body.since ?? String(new Date().getFullYear())).trim();
  const art = VALID_ARTS.has(body.art ?? '') ? body.art! : 'orbit';
  const coverImageUrl = body.coverImageUrl?.trim() || null;
  const paper = (body.paper ?? '#EFE6D6').trim();
  const ink = (body.ink ?? '#1C1B19').trim();
  const accent = (body.accent ?? '#2140A8').trim();
  const accent2 = body.accent2?.trim() || null;
  const status = body.status === 'draft' ? 'draft' : 'published';

  try {
    await c.env.DB.prepare(
      `INSERT INTO sections
         (id, slug, title, subtitle, description, vol, sort_order, since, art,
          cover_image_url, paper, ink, accent, accent2, status, created_at, updated_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, datetime('now'), datetime('now'))`
    )
      .bind(id, slug, title, subtitle, description, vol, order, since, art, coverImageUrl, paper, ink, accent, accent2, status)
      .run();
  } catch (err) {
    const msg = err instanceof Error ? err.message : String(err);
    if (msg.includes('UNIQUE')) {
      return c.json({ error: `Slug "${slug}" already exists` }, 409);
    }
    throw err;
  }

  console.log(JSON.stringify({ event: 'admin_section_created', id, slug, by: c.get('adminEmail') }));
  return c.json(
    {
      ok: true,
      section: {
        id,
        slug,
        title,
        subtitle,
        description,
        vol,
        order,
        since,
        art,
        coverImageUrl: coverImageUrl ?? undefined,
        paper,
        ink,
        accent,
        accent2: accent2 ?? undefined,
        status,
      } satisfies SectionItem,
    },
    201
  );
});

adminApp.put('/sections/:id', async (c) => {
  const id = c.req.param('id');
  const body = (await c.req.json()) as Partial<SectionItem>;
  const title = (body.title ?? '').trim();
  if (!title) return c.json({ error: 'Section title is required' }, 400);

  const slug = sanitizeSlug(body.slug || title);
  const subtitle = (body.subtitle ?? '').trim();
  const description = (body.description ?? '').trim();
  const vol = Number.isFinite(body.vol) ? Number(body.vol) : 1;
  const order = Number.isFinite(body.order) ? Number(body.order) : 99;
  const since = (body.since ?? '2026').trim();
  const art = VALID_ARTS.has(body.art ?? '') ? body.art! : 'orbit';
  const coverImageUrl = body.coverImageUrl?.trim() || null;
  const paper = (body.paper ?? '#EFE6D6').trim();
  const ink = (body.ink ?? '#1C1B19').trim();
  const accent = (body.accent ?? '#2140A8').trim();
  const accent2 = body.accent2?.trim() || null;
  const status = body.status === 'draft' ? 'draft' : 'published';

  try {
    const res = await c.env.DB.prepare(
      `UPDATE sections
       SET slug = ?, title = ?, subtitle = ?, description = ?, vol = ?, sort_order = ?,
           since = ?, art = ?, cover_image_url = ?, paper = ?, ink = ?, accent = ?,
           accent2 = ?, status = ?, updated_at = datetime('now')
       WHERE id = ?`
    )
      .bind(slug, title, subtitle, description, vol, order, since, art, coverImageUrl, paper, ink, accent, accent2, status, id)
      .run();

    if (!res.meta.changes) {
      return c.json({ error: 'Section not found' }, 404);
    }
  } catch (err) {
    const msg = err instanceof Error ? err.message : String(err);
    if (msg.includes('UNIQUE')) {
      return c.json({ error: `Slug "${slug}" already exists` }, 409);
    }
    throw err;
  }

  console.log(JSON.stringify({ event: 'admin_section_updated', id, by: c.get('adminEmail') }));
  return c.json({ ok: true });
});

adminApp.delete('/sections/:id', async (c) => {
  const id = c.req.param('id');
  // 显式先删该栏目下文章再删栏目（兼容未开启 FK cascade 的 SQLite 连接）
  await c.env.DB.batch([
    c.env.DB.prepare('DELETE FROM posts WHERE section_id = ?').bind(id),
    c.env.DB.prepare('DELETE FROM sections WHERE id = ?').bind(id),
  ]);
  console.log(JSON.stringify({ event: 'admin_section_deleted', id, by: c.get('adminEmail') }));
  return c.json({ ok: true });
});

// 4. 文章 CRUD
adminApp.post('/posts', async (c) => {
  const body = (await c.req.json()) as Partial<PostItem>;
  const title = (body.title ?? '').trim();
  const sectionId = (body.sectionId ?? '').trim();
  if (!title || !sectionId) {
    return c.json({ error: 'Title and sectionId are required' }, 400);
  }

  const id = `p-${crypto.randomUUID().slice(0, 8)}`;
  const slug = sanitizeSlug(body.slug || `${title}-${id.slice(-4)}`);
  const kicker = body.kicker?.trim() || null;
  const date = (body.date ?? new Date().toISOString().slice(0, 10)).trim();
  const excerpt = (body.excerpt ?? '').trim();
  const coverImageUrl = body.coverImageUrl?.trim() || null;
  const p1 = (body.previewPages?.[0] ?? '').trim();
  const p2 = (body.previewPages?.[1] ?? '').trim();
  const bodyMarkdown = body.bodyMarkdown ?? '';
  const tags = normalizeTags(body.tags);
  const status = body.status === 'draft' ? 'draft' : 'published';

  try {
    await c.env.DB.prepare(
      `INSERT INTO posts
         (id, slug, section_id, title, kicker, date, excerpt, cover_image_url,
          preview_page_1, preview_page_2, body_markdown, tags, status, created_at, updated_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, datetime('now'), datetime('now'))`
    )
      .bind(id, slug, sectionId, title, kicker, date, excerpt, coverImageUrl, p1, p2, bodyMarkdown, JSON.stringify(tags), status)
      .run();
  } catch (err) {
    const msg = err instanceof Error ? err.message : String(err);
    if (msg.includes('UNIQUE')) {
      return c.json({ error: `Post slug "${slug}" already exists` }, 409);
    }
    throw err;
  }

  console.log(JSON.stringify({ event: 'admin_post_created', id, sectionId, by: c.get('adminEmail') }));
  return c.json(
    {
      ok: true,
      post: {
        id,
        slug,
        sectionId,
        title,
        kicker: kicker ?? undefined,
        date,
        excerpt,
        coverImageUrl: coverImageUrl ?? undefined,
        previewPages: [p1, p2],
        bodyMarkdown,
        tags,
        views: 0,
        likes: 0,
        status,
      } satisfies PostItem,
    },
    201
  );
});

adminApp.put('/posts/:id', async (c) => {
  const id = c.req.param('id');
  const body = (await c.req.json()) as Partial<PostItem>;
  const title = (body.title ?? '').trim();
  const sectionId = (body.sectionId ?? '').trim();
  if (!title || !sectionId) {
    return c.json({ error: 'Title and sectionId are required' }, 400);
  }

  const slug = sanitizeSlug(body.slug || id);
  const kicker = body.kicker?.trim() || null;
  const date = (body.date ?? new Date().toISOString().slice(0, 10)).trim();
  const excerpt = (body.excerpt ?? '').trim();
  const coverImageUrl = body.coverImageUrl?.trim() || null;
  const p1 = (body.previewPages?.[0] ?? '').trim();
  const p2 = (body.previewPages?.[1] ?? '').trim();
  const bodyMarkdown = body.bodyMarkdown ?? '';
  const tags = normalizeTags(body.tags);
  const status = body.status === 'draft' ? 'draft' : 'published';

  try {
    const res = await c.env.DB.prepare(
      `UPDATE posts
       SET slug = ?, section_id = ?, title = ?, kicker = ?, date = ?, excerpt = ?,
           cover_image_url = ?, preview_page_1 = ?, preview_page_2 = ?,
           body_markdown = ?, tags = ?, status = ?, updated_at = datetime('now')
       WHERE id = ?`
    )
      .bind(slug, sectionId, title, kicker, date, excerpt, coverImageUrl, p1, p2, bodyMarkdown, JSON.stringify(tags), status, id)
      .run();

    if (!res.meta.changes) {
      return c.json({ error: 'Post not found' }, 404);
    }
  } catch (err) {
    const msg = err instanceof Error ? err.message : String(err);
    if (msg.includes('UNIQUE')) {
      return c.json({ error: `Post slug "${slug}" already exists` }, 409);
    }
    throw err;
  }

  console.log(JSON.stringify({ event: 'admin_post_updated', id, by: c.get('adminEmail') }));
  return c.json({ ok: true });
});

adminApp.delete('/posts/:id', async (c) => {
  const id = c.req.param('id');
  await c.env.DB.prepare('DELETE FROM posts WHERE id = ?').bind(id).run();
  console.log(JSON.stringify({ event: 'admin_post_deleted', id, by: c.get('adminEmail') }));
  return c.json({ ok: true });
});

// 5. R2 媒体上传与删除（支持图片、MP4/WebM/MOV 视频、PDF 论文附件；拒绝 SVG 防 XSS）
adminApp.post('/media', async (c) => {
  const form = await c.req.formData();
  const file = form.get('file');
  if (!(file instanceof File)) {
    return c.json({ error: 'Missing file field' }, 400);
  }
  const spec = ALLOWED_MEDIA_MIMES[file.type];
  if (!spec) {
    return c.json(
      { error: '仅支持 JPG/PNG/WebP/GIF/AVIF 图片、MP4/WebM/MOV 视频及 PDF 文件' },
      400
    );
  }
  if (file.size <= 0 || file.size > spec.maxBytes) {
    const mb = Math.round(spec.maxBytes / (1024 * 1024));
    return c.json({ error: `文件大小需在 1B 到 ${mb}MB 之间` }, 400);
  }

  const ym = new Date().toISOString().slice(0, 7);
  const key = `uploads/${ym}/${crypto.randomUUID()}.${spec.ext}`;

  await c.env.MEDIA.put(key, file.stream(), {
    httpMetadata: { contentType: file.type },
  });

  console.log(
    JSON.stringify({
      event: 'admin_media_uploaded',
      key,
      size: file.size,
      contentType: file.type,
      by: c.get('adminEmail'),
    })
  );

  return c.json(
    {
      ok: true,
      item: {
        key,
        url: `/media/${key}`,
        size: file.size,
        uploaded: new Date().toISOString(),
        contentType: file.type,
      },
    },
    201
  );
});

adminApp.delete('/media/*', async (c) => {
  const key = c.req.path.replace(/^\/api\/admin\/media\//, '');
  if (!key || key.includes('..') || key.startsWith('/') || !/^[a-zA-Z0-9._/-]+$/.test(key)) {
    return c.json({ error: 'Invalid media key' }, 400);
  }
  await c.env.MEDIA.delete(key);
  console.log(JSON.stringify({ event: 'admin_media_deleted', key, by: c.get('adminEmail') }));
  return c.json({ ok: true });
});
