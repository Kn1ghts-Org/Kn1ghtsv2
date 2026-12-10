import { defineConfig } from 'vite';
import { resolve } from 'node:path';

const pages = ['home', 'team', 'fieldwork', 'manual', 'access', 'events', 'weekly-challenge', 'login', 'register', 'contact', 'security', 'blog/web-ctf-field-guide'];
const input = Object.fromEntries(pages.map(page => [
  page,
  resolve(import.meta.dirname, page === 'home' ? 'index.html' : `${page}/index.html`),
]));

// Cover the first paint while the client bundle initializes. A short timeout
// gives visitors the page even if the bundle cannot start.
const openingHead = {
  name: 'opening-first-paint',
  transformIndexHtml() {
    return [
      {
        tag: 'style',
        children: `
          html.opening-pending::before { content: ""; position: fixed; inset: 0; z-index: 1000; background: #f7f5ed; }
          html[data-theme="dark"] { background: #141821; color-scheme: dark; }
          html[data-theme="dark"].opening-pending::before { background: #141821; }
        `,
        injectTo: 'head-prepend',
      },
      {
        tag: 'script',
        children: `
          try {
            if (localStorage.getItem('kn1ghts-theme') === 'dark') document.documentElement.dataset.theme = 'dark';
          } catch {}
          try {
            const reduceMotion = matchMedia('(prefers-reduced-motion: reduce)').matches;
            if (!reduceMotion && !sessionStorage.getItem('kn1ghts-opening-seen')) {
              document.documentElement.classList.add('opening-pending');
              setTimeout(() => document.documentElement.classList.remove('opening-pending'), 1400);
              const artwork = document.createElement('link');
              artwork.rel = 'preload';
              artwork.as = 'image';
              artwork.href = '/assets/kn1ghts-emblem.webp';
              document.head.append(artwork);
            }
          } catch {}
        `,
        injectTo: 'head-prepend',
      },
    ];
  },
};

const devApi = {
  name: 'kn1ghts-local-api',
  async configureServer(server) {
    const { useLocalApi } = await import('./server/local.js');
    useLocalApi(server);
  },
};

export default defineConfig({ plugins: [openingHead, devApi], build: { outDir: 'dist/client', rollupOptions: { input } } });
