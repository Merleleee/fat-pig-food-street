import fs from 'node:fs';
import path from 'node:path';
import { defineConfig, Plugin } from 'vite';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';

/**
 * Injects the exact hashed JS/CSS bundle paths from dist/assets/ into dist/sw.js
 * so a new Service Worker NEVER activates until the complete new app bundle is safely cached.
 */
function precacheBundlePlugin(): Plugin {
  return {
    name: 'precache-bundle-in-sw',
    closeBundle() {
      const distDir = path.resolve(__dirname, 'dist');
      const swPath = path.join(distDir, 'sw.js');
      const assetsDir = path.join(distDir, 'assets');
      if (!fs.existsSync(swPath) || !fs.existsSync(assetsDir)) return;

      const bundleFiles = fs
        .readdirSync(assetsDir)
        .filter((f) => f.endsWith('.js') || f.endsWith('.css'))
        .map((f) => `./assets/${f}`);

      const swSrc = fs.readFileSync(swPath, 'utf-8');
      const injected = swSrc.replace(
        '/*__PRECACHE_BUNDLES__*/',
        bundleFiles.map((f) => `  '${f}',`).join('\n')
      );
      fs.writeFileSync(swPath, injected, 'utf-8');
    },
  };
}

export default defineConfig({
  base: './',
  plugins: [react(), tailwindcss(), precacheBundlePlugin()],
  server: {
    port: 5173,
    host: true,
    allowedHosts: true,
  },
  preview: {
    port: 4173,
    host: true,
    allowedHosts: true,
  },
});
