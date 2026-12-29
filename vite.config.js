import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';

export default defineConfig({
  plugins: [react(), tailwindcss(), {
    name: 'version-entry-assets',
    apply: 'build',
    transformIndexHtml: {
      order: 'post',
      handler(html) {
        const version = Date.now().toString(36);
        return html.replace(/(src|href)="(\/assets\/[^"?]+)"/g,
          (_, attribute, path) => `${attribute}="${path}?build=${version}"`);
      }
    }
  }],
  publicDir: false,
  build: {
    outDir: 'dist',
    emptyOutDir: true,
    sourcemap: false,
    assetsInlineLimit: 40000
  },
  server: {
    port: 5173,
    proxy: {
      '/api': {
        target: 'http://127.0.0.1:8787',
        changeOrigin: true
      }
    }
  }
});
