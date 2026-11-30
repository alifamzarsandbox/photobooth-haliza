import { defineConfig } from 'vite';
import { readFileSync } from 'node:fs';

export default defineConfig({
  base: './',
  plugins: [{
    name: 'precache-photobooth-build',
    apply: 'build',
    generateBundle(_, bundle) {
      const assets = Object.keys(bundle).filter(name => /\.(js|css|woff2)$/.test(name)).sort();
      const entry = Object.values(bundle).find(file => file.type === 'chunk' && file.isEntry);
      const worker = readFileSync(new URL('./public/sw.js', import.meta.url), 'utf8')
        .replace('/* bundled assets */', assets.map(name => JSON.stringify('./' + name) + ',').join('\n  '))
        .replace('haliza-photobooth-v1', 'haliza-photobooth-' + entry.fileName.split('/').pop());
      this.emitFile({ type: 'asset', fileName: 'sw.js', source: worker });
    },
  }],
  build: {
    outDir: 'dist',
    assetsDir: 'assets',
    sourcemap: false,
    minify: 'esbuild',
    target: 'es2020',
    rollupOptions: {
      output: {
        manualChunks: undefined,
      },
    },
  },
  server: {
    host: true,
    port: 5173,
  },
  preview: {
    host: true,
    port: 4173,
  },
});
