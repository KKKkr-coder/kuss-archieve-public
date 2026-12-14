import { resolve } from 'node:path';
import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import { cloudflare } from '@cloudflare/vite-plugin';

export default defineConfig({
  plugins: [react(), cloudflare()],
  environments: {
    client: {
      build: {
        rollupOptions: {
          // 仅对客户端（浏览器端）启用多入口，前后台完全分包；不影响 Worker ssr 入口
          input: {
            main: resolve(import.meta.dirname, 'index.html'),
            admin: resolve(import.meta.dirname, 'admin.html'),
          },
        },
      },
    },
  },
  server: {
    host: '127.0.0.1',
    port: 4321,
  },
  preview: {
    host: '127.0.0.1',
    port: 4321,
  },
});
