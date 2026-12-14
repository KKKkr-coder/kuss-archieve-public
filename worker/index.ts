import { Hono } from 'hono';
import type { ArchivePayload, CoverArtKind, PostItem, SectionItem, SiteSettings } from '../src/lib/types';
import { adminApp } from './admin';
import { requireAccessAdmin, type AdminVariables } from './auth';

type SettingsRow = {
  data: string;
};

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

const app = new Hono<{ Bindings: Env; Variables: AdminVariables }>();

// 安全响应头
app.use('*', async (c, next) => {
  await next();
  c.header('X-Content-Type-Options', 'nosniff');
  c.header('Referrer-Policy', 'strict-origin-when-cross-origin');
});

const publishedPosts = `FROM posts p
  INNER JOIN sections s ON s.id = p.section_id
  WHERE p.status = 'published' AND s.status = 'published'`;

function escapeXml(value: string): string {
  return value
    .replace(/[^\t\n\r\u0020-\uD7FF\uE000-\uFFFD\u{10000}-\u{10FFFF}]/gu, '')
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
    .replaceAll("'", '&apos;');
}

function postUrl(origin: string, slug: string): string {
  return `${origin}/post/${encodeURIComponent(slug)}`;
}

function xmlResponse(type: string, body: string) {
  return new Response(`<?xml version="1.0" encoding="UTF-8"?>\n${body}`, {
    headers: {
      'Content-Type': `${type}; charset=utf-8`,
      'Cache-Control': 'public, max-age=300',
    },
  });
}

app.get('/rss.xml', async (c) => {
  const { origin } = new URL(c.req.url);
  const [settings, posts] = await c.env.DB.batch([
    c.env.DB.prepare('SELECT data FROM site_settings WHERE id = 1'),
    c.env.DB.prepare(`SELECT p.slug, p.title, p.excerpt, p.date ${publishedPosts}
      ORDER BY p.date DESC, p.created_at DESC LIMIT 50`),
  ]);
  const data = (settings.results[0] as SettingsRow | undefined)?.data;
  if (!data) return c.text('Site settings not initialized', 503);
  const { siteName, siteDescription } = JSON.parse(data) as SiteSettings;
  const items = (posts.results as Pick<PostRow, 'slug' | 'title' | 'excerpt' | 'date'>[]).map((post) => {
    const link = escapeXml(postUrl(origin, post.slug));
    const date = new Date(post.date);
    return `<item>
      <title>${escapeXml(post.title)}</title>
      <link>${link}</link>
      <guid isPermaLink="true">${link}</guid>
      <description>${escapeXml(post.excerpt)}</description>
      ${Number.isFinite(date.getTime()) ? `<pubDate>${date.toUTCString()}</pubDate>` : ''}
    </item>`;
  });
  return xmlResponse('application/rss+xml', `<rss version="2.0"><channel>
    <title>${escapeXml(siteName)}</title>
    <link>${escapeXml(origin)}/</link>
    <description>${escapeXml(siteDescription)}</description>
    ${items.join('\n')}
  </channel></rss>`);
});

app.get('/sitemap.xml', async (c) => {
  const { origin } = new URL(c.req.url);
  const { results } = await c.env.DB.prepare(`SELECT p.slug, p.date ${publishedPosts} ORDER BY p.slug`)
    .all<Pick<PostRow, 'slug' | 'date'>>();
  const urls = ['/', '/index', '/about'].map((path) => `<url><loc>${escapeXml(origin + path)}</loc></url>`);
  for (const post of results) {
    const loc = escapeXml(postUrl(origin, post.slug));
    const date = new Date(post.date);
    const lastmod = Number.isFinite(date.getTime()) ? `<lastmod>${date.toISOString().slice(0, 10)}</lastmod>` : '';
    urls.push(`<url><loc>${loc}</loc>${lastmod}</url>`);
  }
  return xmlResponse('application/xml', `<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
    ${urls.join('\n')}
  </urlset>`);
});

function readPostSlug(pathname: string): string | null {
  // Decode the raw segment once. Hono may tolerate malformed percent escapes.
  const segment = /^\/post\/([^/]+)\/?$/.exec(pathname)?.[1];
  if (!segment) return null;
  try {
    const slug = decodeURIComponent(segment);
    return /[/\\\x00-\x1f]/.test(slug) ? null : slug;
  } catch {
    return null;
  }
}

function coverUrl(origin: string, cover: string | null): string | null {
  if (!cover || !URL.canParse(cover, origin)) return null;
  const url = new URL(cover, origin);
  return url.protocol === 'https:' || url.protocol === 'http:' ? url.href : null;
}

app.get('/post/*', async (c) => {
  const { origin, pathname } = new URL(c.req.url);
  const slug = readPostSlug(pathname);
  const post = slug
    ? await c.env.DB.prepare(`SELECT p.title, p.excerpt, p.cover_image_url ${publishedPosts}
        AND p.slug = ? LIMIT 1`)
        .bind(slug)
        .first<Pick<PostRow, 'title' | 'excerpt' | 'cover_image_url'>>()
    : null;
  const page = await c.env.ASSETS.fetch(new Request(`${origin}/index.html`));
  if (!page.ok) return page;

  const headers = new Headers(page.headers);
  headers.delete('ETag');
  headers.delete('Last-Modified');
  headers.delete('Content-Length');
  headers.set('Content-Type', 'text/html; charset=utf-8');
  headers.set('Cache-Control', 'no-cache');
  const rewriter = new HTMLRewriter();
  if (!post || !slug) {
    headers.set('X-Robots-Tag', 'noindex');
    rewriter.on('head', {
      element(head) {
        head.append('<meta name="robots" content="noindex">', { html: true });
      },
    });
    return rewriter.transform(new Response(page.body, { status: 404, headers }));
  }

  const title = escapeXml(post.title);
  const description = escapeXml(post.excerpt || post.title);
  const canonical = escapeXml(postUrl(origin, slug));
  const image = coverUrl(origin, post.cover_image_url);
  return rewriter
    .on('title', { element(el) { el.setInnerContent(post.title); } })
    .on('meta[name="description"], link[rel="canonical"]', { element(el) { el.remove(); } })
    .on('head', {
      element(head) {
        head.append(`
        <meta name="description" content="${description}">
        <link rel="canonical" href="${canonical}">
        <meta property="og:title" content="${title}">
        <meta property="og:description" content="${description}">
        <meta property="og:type" content="article">
        <meta property="og:url" content="${canonical}">
        ${image ? `<meta property="og:image" content="${escapeXml(image)}">` : ''}
        <meta name="twitter:card" content="${image ? 'summary_large_image' : 'summary'}">
        `, { html: true });
      },
    })
    .transform(new Response(page.body, { headers }));
});

// 健康检查
app.get('/api/public/health', async (c) => {
  try {
    await c.env.DB.prepare('SELECT 1 AS ok').first();
    return c.json({ ok: true, db: 'connected' });
  } catch (err) {
    console.error(
      JSON.stringify({
        event: 'health_check_failed',
        error: err instanceof Error ? err.message : String(err),
      })
    );
    return c.json({ ok: false, error: 'Database unavailable' }, 503);
  }
});

// 公开只读归档接口：严格只返回 status = 'published' 的栏目与文章
app.get('/api/public/archive', async (c) => {
  try {
    const [settingsRes, sectionsRes, postsRes] = await c.env.DB.batch([
      c.env.DB.prepare('SELECT data FROM site_settings WHERE id = 1 LIMIT 1'),
      c.env.DB.prepare(
        `SELECT id, slug, title, subtitle, description, vol, sort_order, since, art,
                cover_image_url, paper, ink, accent, accent2, status
         FROM sections
         WHERE status = 'published'
         ORDER BY sort_order ASC, vol ASC`
      ),
      c.env.DB.prepare(
        `SELECT p.id, p.slug, p.section_id, p.title, p.kicker, p.date, p.excerpt,
                p.cover_image_url, p.preview_page_1, p.preview_page_2, p.body_markdown,
                p.tags, p.views, p.likes, p.status
         ${publishedPosts}
         ORDER BY p.date DESC, p.created_at DESC`
      ),
    ]);

    const rawSettings = (settingsRes.results as SettingsRow[])[0]?.data;
    if (!rawSettings) {
      return c.json({ error: 'Site settings not initialized' }, 503);
    }

    const settings = JSON.parse(rawSettings) as SiteSettings;

    const sections: SectionItem[] = (sectionsRes.results as SectionRow[]).map((row) => ({
      id: row.id,
      slug: row.slug,
      title: row.title,
      subtitle: row.subtitle,
      description: row.description,
      vol: row.vol,
      order: row.sort_order,
      since: row.since,
      art: row.art as CoverArtKind,
      coverImageUrl: row.cover_image_url ?? undefined,
      paper: row.paper,
      ink: row.ink,
      accent: row.accent,
      accent2: row.accent2 ?? undefined,
      status: row.status,
    }));

    const posts: PostItem[] = (postsRes.results as PostRow[]).map((row) => {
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
    });

    const payload: ArchivePayload = { settings, sections, posts };

    console.log(
      JSON.stringify({
        event: 'public_archive_served',
        sections: sections.length,
        posts: posts.length,
      })
    );

    c.header('Cache-Control', 'public, max-age=5, stale-while-revalidate=30');
    return c.json(payload);
  } catch (err) {
    console.error(
      JSON.stringify({
        event: 'public_archive_error',
        error: err instanceof Error ? err.message : String(err),
      })
    );
    return c.json({ error: 'Failed to load archive' }, 500);
  }
});

// 公开文章计数：记录一次访问（仅允许已发布文章）
app.post('/api/public/posts/:id/view', async (c) => {
  const id = c.req.param('id').trim();
  if (!id || id.length > 80) return c.json({ error: 'Invalid post id' }, 400);

  c.header('Cache-Control', 'no-store');
  const row = await c.env.DB.prepare(
    `UPDATE posts
     SET views = views + 1
     WHERE id = ? AND status = 'published'
     RETURNING views, likes`
  )
    .bind(id)
    .first<{ views: number; likes: number }>();

  if (!row) {
    return c.json({ error: 'Post not found' }, 404);
  }
  return c.json({ ok: true, id, views: Number(row.views), likes: Number(row.likes) });
});

// 公开文章点赞：支持 +1 或 -1 切换（严格限制每次步长，防止刷大数值）
app.post('/api/public/posts/:id/like', async (c) => {
  const id = c.req.param('id').trim();
  if (!id || id.length > 80) return c.json({ error: 'Invalid post id' }, 400);

  let delta = 1;
  try {
    const body = (await c.req.json()) as { delta?: unknown };
    if (body && body.delta === -1) delta = -1;
  } catch {
    // 允许空 body，默认 +1
  }

  c.header('Cache-Control', 'no-store');
  const row = await c.env.DB.prepare(
    `UPDATE posts
     SET likes = MAX(0, likes + ?)
     WHERE id = ? AND status = 'published'
     RETURNING views, likes`
  )
    .bind(delta, id)
    .first<{ views: number; likes: number }>();

  if (!row) {
    return c.json({ error: 'Post not found' }, 404);
  }
  return c.json({ ok: true, id, views: Number(row.views), likes: Number(row.likes) });
});

// R2 公开图片/视频/PDF 流式读取（支持 HTTP Range 206，保障视频拖动与 Safari 播放）
app.get('/media/*', async (c) => {
  const key = c.req.path.replace(/^\/media\//, '');
  if (!key || key.includes('..') || key.startsWith('/') || !/^[a-zA-Z0-9._/-]+$/.test(key)) {
    return c.json({ error: 'Invalid media key' }, 400);
  }

  const rangeHeader = c.req.header('Range');
  const object = rangeHeader
    ? await c.env.MEDIA.get(key, { range: c.req.raw.headers })
    : await c.env.MEDIA.get(key);

  if (!object) {
    return c.json({ error: 'Not found' }, 404);
  }

  const etag = object.httpEtag;
  if (!rangeHeader && c.req.header('If-None-Match') === etag) {
    return c.body(null, 304);
  }

  const headers = new Headers();
  object.writeHttpMetadata(headers);
  headers.set('ETag', etag);
  headers.set('Accept-Ranges', 'bytes');
  headers.set('Cache-Control', 'public, max-age=31536000, immutable');
  headers.set('X-Content-Type-Options', 'nosniff');

  if (rangeHeader && object.range && 'offset' in object.range && typeof object.range.offset === 'number') {
    const start = object.range.offset;
    const length = object.range.length ?? Math.max(0, object.size - start);
    const end = Math.max(start, start + length - 1);
    headers.set('Content-Range', `bytes ${start}-${end}/${object.size}`);
    headers.set('Content-Length', String(length));
    return new Response(object.body, { status: 206, headers });
  }

  headers.set('Content-Length', String(object.size));
  return new Response(object.body, { status: 200, headers });
});

// 受 Cloudflare Access JWT + 邮箱白名单双重保护的管理接口
app.route('/api/admin', adminApp);

// 未知 API 路径返回 404 JSON，不落回 SPA HTML
app.all('/api/*', (c) => {
  return c.json({ error: 'Not found' }, 404);
});

// 受保护的独立管理后台页面：未通过 Access JWT 校验绝不下发 admin.html
const serveProtectedAdmin = async (c: Parameters<typeof requireAccessAdmin>[0]) => {
  const url = new URL(c.req.url);
  url.pathname = '/admin.html';
  const res = await c.env.ASSETS.fetch(new Request(url.toString(), { method: 'GET' }));
  const headers = new Headers(res.headers);
  headers.set('Cache-Control', 'no-store');
  headers.set('X-Robots-Tag', 'noindex, nofollow');
  return new Response(res.body, { status: res.status, headers });
};

app.get('/admin', requireAccessAdmin, serveProtectedAdmin);
app.get('/admin.html', requireAccessAdmin, serveProtectedAdmin);
app.get('/admin/*', requireAccessAdmin, serveProtectedAdmin);

// /index 直刷返回 index.html
app.get('/index', (c) => {
  const url = new URL(c.req.url);
  url.pathname = '/index.html';
  return c.env.ASSETS.fetch(new Request(url.toString(), { method: 'GET' }));
});

// 其余所有路径交由 Workers Static Assets（配置了 single-page-application）
app.all('*', (c) => {
  return c.env.ASSETS.fetch(c.req.raw);
});

export default {
  fetch: app.fetch,
} satisfies ExportedHandler<Env>;
