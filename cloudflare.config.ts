import fs from 'node:fs';
import { resolve } from 'node:path';
import { bindings, defineConfig } from 'cf/config';

type LocalCfConfig = {
  accountId?: string;
  domain?: string;
  d1DatabaseId?: string;
  d1DatabaseName?: string;
  r2BucketName?: string;
  accessTeamDomain?: string;
  accessAud?: string;
  adminAllowedEmails?: string;
};

function readLocalConfig(): LocalCfConfig {
  const localPath = resolve(import.meta.dirname, 'cloudflare.local.json');
  if (!fs.existsSync(localPath)) return {};
  try {
    return JSON.parse(fs.readFileSync(localPath, 'utf8')) as LocalCfConfig;
  } catch {
    return {};
  }
}

const local = readLocalConfig();
const accountId = process.env.CLOUDFLARE_ACCOUNT_ID || local.accountId || undefined;
const domain = process.env.SITE_DOMAIN || local.domain || '';
const d1DatabaseId = process.env.D1_DATABASE_ID || local.d1DatabaseId || undefined;
const d1DatabaseName = process.env.D1_DATABASE_NAME || local.d1DatabaseName || 'kuss-archive-db';
const r2BucketName = process.env.R2_BUCKET_NAME || local.r2BucketName || 'kuss-archive-media';
const accessTeamDomain = process.env.ACCESS_TEAM_DOMAIN || local.accessTeamDomain || '';
const accessAud = process.env.ACCESS_AUD || local.accessAud || '';
const adminAllowedEmails = process.env.ADMIN_ALLOWED_EMAILS || local.adminAllowedEmails || '';

export default defineConfig({
  ...(accountId ? { accountId } : {}),
  worker: {
    name: 'kuss-archive',
    entrypoint: './worker/index.ts',
    compatibilityDate: '2026-12-08',
    compatibilityFlags: ['nodejs_compat'],
    workersDev: !domain,
    ...(domain ? { domains: [domain] } : {}),
    observability: {
      enabled: true,
      logs: {
        enabled: true,
        headSamplingRate: 1,
      },
      traces: {
        enabled: true,
        headSamplingRate: 0.1,
      },
    },
    assets: {
      htmlHandling: 'none',
      notFoundHandling: 'single-page-application',
      runWorkerFirst: [
        '/api/*', '/media/*', '/index', '/rss.xml', '/sitemap.xml', '/post/*',
        '/admin', '/admin/*', '/admin.html',
      ],
    },
    env: {
      DB: bindings.d1({
        ...(d1DatabaseId ? { id: d1DatabaseId } : {}),
        name: d1DatabaseName,
      }),
      MEDIA: bindings.r2({
        name: r2BucketName,
      }),
      ASSETS: bindings.assets(),
      // Cloudflare Access 鉴权参数从本地 cloudflare.local.json 或环境变量注入；未填时后台默认锁定拒绝访问
      ACCESS_TEAM_DOMAIN: bindings.text(accessTeamDomain),
      ACCESS_AUD: bindings.text(accessAud),
      ADMIN_ALLOWED_EMAILS: bindings.text(adminAllowedEmails),
    },
  },
});
