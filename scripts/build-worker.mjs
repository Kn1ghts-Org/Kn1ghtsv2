import { readdir, readFile, mkdir, rm } from 'node:fs/promises';
import { resolve } from 'node:path';
import { build } from 'vite';

const files = {};
async function collect(directory, prefix = '') {
  for (const entry of await readdir(directory, { withFileTypes: true })) {
    const path = resolve(directory, entry.name);
    const url = prefix + '/' + entry.name;
    if (entry.isDirectory()) await collect(path, url);
    else files[url] = (await readFile(path)).toString('base64');
  }
}
await collect(resolve('dist/client'));
await mkdir('dist/server', { recursive: true });
await build({
  configFile: false,
  publicDir: false,
  plugins: [{
    name: 'kn1ghts-static',
    resolveId(id) { return id === 'virtual:kn1ghts-static' ? '\0kn1ghts-static' : null; },
    load(id) { return id === '\0kn1ghts-static' ? 'export default ' + JSON.stringify(files) : null; },
  }],
  build: {
    outDir: 'dist/server', emptyOutDir: true, target: 'es2022',
    lib: { entry: 'server/index.js', formats: ['es'], fileName: () => 'index.js' },
    rollupOptions: { output: { inlineDynamicImports: true } },
  },
});
await rm('dist/client', { recursive: true });
