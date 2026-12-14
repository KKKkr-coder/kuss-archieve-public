import type { Context, Next } from 'hono';

type JwkKey = JsonWebKey & { kid?: string; alg?: string; use?: string };
type JwksResponse = { keys: JwkKey[] };

type AccessPayload = {
  aud?: string | string[];
  iss?: string;
  sub?: string;
  email?: string;
  exp?: number;
  nbf?: number;
  iat?: number;
};

// 仅缓存 Cloudflare Access 公钥（无请求态数据），减少重复请求 JWKS
const jwksCache = new Map<string, { keys: JwkKey[]; fetchedAt: number }>();
const JWKS_TTL_MS = 10 * 60 * 1000;

function base64UrlToBytes(input: string): Uint8Array {
  const padded = input.replace(/-/g, '+').replace(/_/g, '/') + '='.repeat((4 - (input.length % 4)) % 4);
  const bin = atob(padded);
  const out = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i);
  return out;
}

function decodeJwtPart<T>(part: string): T {
  const bytes = base64UrlToBytes(part);
  return JSON.parse(new TextDecoder().decode(bytes)) as T;
}

async function getJwks(teamDomain: string, forceRefresh = false): Promise<JwkKey[]> {
  const cached = jwksCache.get(teamDomain);
  if (!forceRefresh && cached && Date.now() - cached.fetchedAt < JWKS_TTL_MS) {
    return cached.keys;
  }
  const url = `https://${teamDomain}/cdn-cgi/access/certs`;
  const res = await fetch(url, { headers: { Accept: 'application/json' } });
  if (!res.ok) {
    throw new Error(`Failed to fetch Cloudflare Access JWKS (${res.status})`);
  }
  const data = (await res.json()) as JwksResponse;
  if (!Array.isArray(data.keys)) {
    throw new Error('Invalid Cloudflare Access JWKS payload');
  }
  jwksCache.set(teamDomain, { keys: data.keys, fetchedAt: Date.now() });
  return data.keys;
}

async function verifyRs256(token: string, jwk: JwkKey): Promise<boolean> {
  const [headerB64, payloadB64, sigB64] = token.split('.');
  if (!headerB64 || !payloadB64 || !sigB64) return false;
  const key = await crypto.subtle.importKey(
    'jwk',
    jwk,
    { name: 'RSASSA-PKCS1-v1_5', hash: 'SHA-256' },
    false,
    ['verify']
  );
  const data = new TextEncoder().encode(`${headerB64}.${payloadB64}`);
  const sig = base64UrlToBytes(sigB64);
  return crypto.subtle.verify('RSASSA-PKCS1-v1_5', key, sig, data);
}

function extractJwtFromRequest(req: Request): string | null {
  const headerJwt = req.headers.get('Cf-Access-Jwt-Assertion');
  if (headerJwt && headerJwt.trim()) return headerJwt.trim();

  // 兜底：部分导航场景 Cloudflare Access 也会携带 CF_Authorization Cookie
  const cookie = req.headers.get('Cookie');
  if (cookie) {
    for (const pair of cookie.split(';')) {
      const idx = pair.indexOf('=');
      if (idx === -1) continue;
      const k = pair.slice(0, idx).trim();
      if (k === 'CF_Authorization') {
        const v = pair.slice(idx + 1).trim();
        if (v) return v;
      }
    }
  }
  return null;
}

export interface VerifiedAdmin {
  email: string;
}

/**
 * 校验 Cloudflare Access JWT：
 * 1. 验证 RS256 签名（通过 Access JWKS 公钥）；
 * 2. 验证 iss（Team Domain）、aud（Application AUD）、exp/nbf 时效；
 * 3. 验证邮箱在 ADMIN_ALLOWED_EMAILS 白名单内。
 */
export async function verifyCloudflareAccess(
  request: Request,
  env: Env
): Promise<{ ok: true; admin: VerifiedAdmin } | { ok: false; status: 401 | 403 | 503; reason: string }> {
  const teamDomain = (env.ACCESS_TEAM_DOMAIN ?? '').trim().replace(/^https?:\/\//, '').replace(/\/+$/, '');
  const expectedAud = (env.ACCESS_AUD ?? '').trim();
  const allowedList = (env.ADMIN_ALLOWED_EMAILS ?? '')
    .split(',')
    .map((s: string) => s.trim().toLowerCase())
    .filter(Boolean);

  if (!teamDomain || !expectedAud || allowedList.length === 0) {
    return {
      ok: false,
      status: 503,
      reason: 'Cloudflare Access is not configured on this Worker yet',
    };
  }

  const token = extractJwtFromRequest(request);
  if (!token) {
    return { ok: false, status: 401, reason: 'Missing Cloudflare Access JWT' };
  }

  const parts = token.split('.');
  if (parts.length !== 3) {
    return { ok: false, status: 401, reason: 'Malformed JWT' };
  }

  let header: { kid?: string; alg?: string };
  let payload: AccessPayload;
  try {
    header = decodeJwtPart(parts[0]);
    payload = decodeJwtPart(parts[1]);
  } catch {
    return { ok: false, status: 401, reason: 'Invalid JWT encoding' };
  }

  if (!header || typeof header !== 'object' || !payload || typeof payload !== 'object') {
    return { ok: false, status: 401, reason: 'Malformed JWT' };
  }
  if (header.alg !== 'RS256' || typeof header.kid !== 'string' || !header.kid) {
    return { ok: false, status: 401, reason: 'Unsupported JWT algorithm' };
  }

  const expectedIss = `https://${teamDomain}`;
  if (payload.iss !== expectedIss) {
    return { ok: false, status: 401, reason: 'JWT issuer mismatch' };
  }

  const auds = Array.isArray(payload.aud) ? payload.aud : payload.aud ? [payload.aud] : [];
  if (!auds.includes(expectedAud)) {
    return { ok: false, status: 401, reason: 'JWT audience mismatch' };
  }

  const nowSec = Math.floor(Date.now() / 1000);
  if (typeof payload.exp !== 'number' || payload.exp <= nowSec) {
    return { ok: false, status: 401, reason: 'JWT expired' };
  }
  if (typeof payload.nbf === 'number' && payload.nbf > nowSec + 60) {
    return { ok: false, status: 401, reason: 'JWT not yet valid' };
  }

  try {
    let keys = await getJwks(teamDomain, false);
    let key = keys.find((k) => k.kid === header.kid);
    if (!key) {
      keys = await getJwks(teamDomain, true);
      key = keys.find((k) => k.kid === header.kid);
    }
    if (!key) {
      return { ok: false, status: 401, reason: 'Signing key not found in JWKS' };
    }
    const valid = await verifyRs256(token, key);
    if (!valid) {
      return { ok: false, status: 401, reason: 'Invalid JWT signature' };
    }
  } catch (err) {
    console.error(
      JSON.stringify({
        event: 'access_jwks_verify_error',
        error: err instanceof Error ? err.message : String(err),
      })
    );
    return { ok: false, status: 401, reason: 'Signature verification failed' };
  }

  const email = typeof payload.email === 'string' ? payload.email.trim().toLowerCase() : '';
  if (!email || !allowedList.includes(email)) {
    return { ok: false, status: 403, reason: 'Email not authorized for admin access' };
  }

  return { ok: true, admin: { email } };
}

export type AdminVariables = {
  adminEmail: string;
};

/** Hono 鉴权中间件：保护 /api/admin/* 与 /admin* */
export async function requireAccessAdmin(
  c: Context<{ Bindings: Env; Variables: AdminVariables }>,
  next: Next
) {
  c.header('Cache-Control', 'no-store');
  const result = await verifyCloudflareAccess(c.req.raw, c.env);
  if (!result.ok) {
    console.log(
      JSON.stringify({
        event: 'admin_auth_denied',
        path: c.req.path,
        status: result.status,
        reason: result.reason,
      })
    );
    return c.json({ error: result.reason }, result.status);
  }
  c.set('adminEmail', result.admin.email);
  await next();
}
