import crypto from 'node:crypto';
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

      const files = walkDir(distDir).sort();
      const hasher = crypto.createHash('sha256');
      for (const rel of files) {
        const cleanRel = rel.replace(/^\.\//, '');
        hasher.update(rel);
        hasher.update(fs.readFileSync(path.join(distDir, cleanRel)));
      }
      const buildHash = hasher.digest('hex').slice(0, 8);

      const precacheList = Array.from(new Set(['./', './index.html', ...files])).sort();
      let swContent = fs.readFileSync(swPath, 'utf8');

      const hashToken = '__BUILD_HASH__';
      const placeholder = '/*__PRECACHE_ASSETS__*/ []';
      if (!swContent.includes(hashToken) || !swContent.includes(placeholder)) {
        throw new Error('Expected build hash / precache placeholders not found in sw.js');
      }

      swContent = swContent
        .replace(hashToken, buildHash)
        .replace(placeholder, JSON.stringify(precacheList, null, 2));

      fs.writeFileSync(swPath, swContent, 'utf8');
      console.log(`Injected ${precacheList.length} assets into dist/sw.js (cache: app-shell-${buildHash})`);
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
