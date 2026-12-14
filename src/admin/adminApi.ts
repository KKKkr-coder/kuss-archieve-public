import type { PostItem, SectionItem, SiteSettings } from '../lib/types';

export interface MediaItem {
  key: string;
  url: string;
  size: number;
  uploaded: string;
  contentType: string;
}

export interface AdminBootstrap {
  adminEmail: string;
  settings: SiteSettings;
  sections: SectionItem[];
  posts: PostItem[];
  media: MediaItem[];
}

async function apiJson<T>(url: string, init?: RequestInit): Promise<T> {
  const res = await fetch(url, {
    credentials: 'same-origin',
    ...init,
    headers: {
      Accept: 'application/json',
      ...(init?.body && !(init.body instanceof FormData) ? { 'Content-Type': 'application/json' } : {}),
      ...(init?.headers ?? {}),
    },
  });
  const data = (await res.json().catch(() => ({}))) as { error?: string } & T;
  if (!res.ok) {
    throw new Error(data.error || `Request failed (${res.status})`);
  }
  return data;
}

export const adminApi = {
  bootstrap: () => apiJson<AdminBootstrap>('/api/admin/bootstrap'),

  saveSettings: (settings: SiteSettings) =>
    apiJson<{ ok: true; settings: SiteSettings }>('/api/admin/settings', {
      method: 'PUT',
      body: JSON.stringify(settings),
    }),

  createSection: (section: Omit<SectionItem, 'id'>) =>
    apiJson<{ ok: true; section: SectionItem }>('/api/admin/sections', {
      method: 'POST',
      body: JSON.stringify(section),
    }),

  updateSection: (section: SectionItem) =>
    apiJson<{ ok: true }>(`/api/admin/sections/${encodeURIComponent(section.id)}`, {
      method: 'PUT',
      body: JSON.stringify(section),
    }),

  deleteSection: (id: string) =>
    apiJson<{ ok: true }>(`/api/admin/sections/${encodeURIComponent(id)}`, {
      method: 'DELETE',
    }),

  createPost: (post: Omit<PostItem, 'id'>) =>
    apiJson<{ ok: true; post: PostItem }>('/api/admin/posts', {
      method: 'POST',
      body: JSON.stringify(post),
    }),

  updatePost: (post: PostItem) =>
    apiJson<{ ok: true }>(`/api/admin/posts/${encodeURIComponent(post.id)}`, {
      method: 'PUT',
      body: JSON.stringify(post),
    }),

  deletePost: (id: string) =>
    apiJson<{ ok: true }>(`/api/admin/posts/${encodeURIComponent(id)}`, {
      method: 'DELETE',
    }),

  uploadMedia: (file: File) => {
    const form = new FormData();
    form.append('file', file);
    return apiJson<{ ok: true; item: MediaItem }>('/api/admin/media', {
      method: 'POST',
      body: form,
    });
  },

  deleteMedia: (key: string) =>
    apiJson<{ ok: true }>(`/api/admin/media/${key}`, {
      method: 'DELETE',
    }),
};
