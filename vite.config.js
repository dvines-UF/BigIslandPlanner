import fs from 'node:fs';
import path from 'node:path';
import { defineConfig } from 'vite';

function walkDir(dir, baseDir = dir) {
  const results = [];
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const fullPath = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      results.push(...walkDir(fullPath, baseDir));
    } else {
      const rel = path.relative(baseDir, fullPath).split(path.sep).join('/');
      if (rel !== 'sw.js') {
        results.push(`./${rel}`);
      }
    }
  }
  return results;
}

function injectPrecachePlugin() {
  return {
    name: 'inject-sw-precache',
    apply: 'build',
    closeBundle() {
      const distDir = path.resolve('dist');
      const swPath = path.join(distDir, 'sw.js');
      if (!fs.existsSync(swPath)) {
        throw new Error('dist/sw.js not found during precache injection');
      }
      const files = walkDir(distDir);
      const precacheList = Array.from(new Set(['./', './index.html', ...files])).sort();
      const swContent = fs.readFileSync(swPath, 'utf8');
      const placeholder = '/*__PRECACHE_ASSETS__*/ []';
      if (!swContent.includes(placeholder)) {
        throw new Error('Placeholder /*__PRECACHE_ASSETS__*/ [] not found in sw.js');
      }
      const updated = swContent.replace(placeholder, JSON.stringify(precacheList, null, 2));
      fs.writeFileSync(swPath, updated, 'utf8');
      console.log(`Injected ${precacheList.length} assets into dist/sw.js`);
    },
  };
}

export default defineConfig({
  base: './',
  plugins: [injectPrecachePlugin()],
  build: {
    outDir: 'dist',
    assetsDir: 'assets',
    sourcemap: false,
  },
});
