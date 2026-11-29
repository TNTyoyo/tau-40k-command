import { copyFileSync, existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';

const distDir = resolve(process.cwd(), 'dist');
const outDir = resolve(process.cwd(), 'github-pages');
mkdirSync(outDir, { recursive: true });

let html = readFileSync(join(distDir, 'index.html'), 'utf-8');

// Copy real PWA assets alongside index.html so GitHub Pages is 100% installable & offline-capable
const pwaFiles = [
  'sw.js',
  'manifest.json',
  'icon.svg',
  'icon-192.png',
  'icon-512.png',
  'apple-touch-icon.png',
];
for (const file of pwaFiles) {
  const src = join(distDir, file);
  if (existsSync(src)) {
    copyFileSync(src, join(outDir, file));
  }
}

// Inline CSS & JS into index.html while keeping manifest.json / apple-touch-icon links intact
html = html.replace(
  /<link[^>]+rel="stylesheet"[^>]+href="([^"]+)"[^>]*>/gi,
  (full, href: string) => {
    if (href.startsWith('http')) return full;
    const relPath = href.replace(/^\.?\//, '');
    const css = readFileSync(join(distDir, relPath), 'utf-8');
    return `<style>\n${css}\n</style>`;
  }
);

html = html.replace(
  /<script[^>]+type="module"[^>]+src="([^"]+)"[^>]*><\/script>/gi,
  (_full, src: string) => {
    const relPath = src.replace(/^\.?\//, '');
    const js = readFileSync(join(distDir, relPath), 'utf-8').replace(/<\/script>/gi, '<\\/script>');
    return `<script type="module">\n${js}\n</script>`;
  }
);

const outFile = join(outDir, 'index.html');
writeFileSync(outFile, html, 'utf-8');
const kb = (Buffer.byteLength(html, 'utf-8') / 1024).toFixed(1);
console.log(`[build-single-html] Wrote PWA bundle to ${outDir} (index.html: ${kb} KB + sw.js + manifest.json + PNG icons)`);
