import { MOCK_ARCHIVE } from '../data/mockArchive';
import type { ArchivePayload } from './types';

export interface PostMetricsResponse {
  ok: true;
  id: string;
  views: number;
  likes: number;
}

const LIKED_STORAGE_KEY = 'kuss_archive_liked_posts_v1';
const VIEWED_SESSION_KEY = 'kuss_archive_viewed_posts_v1';

/**
 * 统一的数据加载入口：
 * 优先请求 Cloudflare Worker 提供的 GET /api/public/archive（读取 D1 实时数据）；
 * 仅在纯前端本地 vite dev 且未启动 Worker 时，自动回退到占位数据。
 */
export async function loadArchive(): Promise<ArchivePayload> {
  try {
    const res = await fetch('/api/public/archive', {
      headers: { Accept: 'application/json' },
    });
    if (res.ok) {
      return (await res.json()) as ArchivePayload;
    }
    if (!import.meta.env.DEV) {
      throw new Error(`Archive API error: ${res.status}`);
    }
  } catch (err) {
    if (!import.meta.env.DEV) {
      console.error('Failed to fetch archive:', err);
    }
  }
  return MOCK_ARCHIVE;
}

export async function recordPostView(postId: string): Promise<PostMetricsResponse | null> {
  try {
    const res = await fetch(`/api/public/posts/${encodeURIComponent(postId)}/view`, {
      method: 'POST',
      headers: { Accept: 'application/json' },
    });
    if (res.ok) return (await res.json()) as PostMetricsResponse;
  } catch {
    // 静默容错，不影响阅读体验
  }
  return null;
}

export async function togglePostLike(
  postId: string,
  delta: 1 | -1
): Promise<PostMetricsResponse | null> {
  try {
    const res = await fetch(`/api/public/posts/${encodeURIComponent(postId)}/like`, {
      method: 'POST',
      headers: {
        Accept: 'application/json',
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({ delta }),
    });
    if (res.ok) return (await res.json()) as PostMetricsResponse;
  } catch {
    // 静默容错
  }
  return null;
}

export function readLikedPostIds(): Set<string> {
  try {
    const raw = window.localStorage.getItem(LIKED_STORAGE_KEY);
    if (!raw) return new Set();
    const arr = JSON.parse(raw);
    return Array.isArray(arr) ? new Set(arr.filter((x): x is string => typeof x === 'string')) : new Set();
  } catch {
    return new Set();
  }
}

export function writeLikedPostIds(ids: Set<string>): void {
  try {
    window.localStorage.setItem(LIKED_STORAGE_KEY, JSON.stringify(Array.from(ids)));
  } catch {
    // 忽略无痕模式下 localStorage 限制
  }
}

/** 同一浏览器会话内每篇文章只计一次访问，避免重复触发 */
export function claimSessionView(postId: string): boolean {
  try {
    const raw = window.sessionStorage.getItem(VIEWED_SESSION_KEY);
    const arr: string[] = raw ? JSON.parse(raw) : [];
    if (arr.includes(postId)) return false;
    arr.push(postId);
    window.sessionStorage.setItem(VIEWED_SESSION_KEY, JSON.stringify(arr));
    return true;
  } catch {
    return true;
  }
}
