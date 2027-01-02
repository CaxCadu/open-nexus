// Monta dist/ a partir do TypeScript. Bibliotecas nativas ficam de fora e vêm de node_modules.
import { build, type BuildOptions } from 'esbuild';
import { cpSync, rmSync } from 'node:fs';

rmSync('dist', { recursive: true, force: true });
const comum: BuildOptions = { bundle: true, outdir: 'dist', logLevel: 'warning', external: ['electron', 'koffi', 'sherpa-onnx-node'] };
await Promise.all([
  build({ ...comum, entryPoints: ['app/principal.ts', 'app/ouvido.ts', 'app/olho.ts'], platform: 'node', format: 'esm' }),
  build({ ...comum, entryPoints: ['app/ponte.ts'], platform: 'node', format: 'cjs', outExtension: { '.js': '.cjs' } }),
  build({ ...comum, entryPoints: ['app/barra/barra.ts', 'app/barra/microfone.ts'], platform: 'browser', format: 'esm' }),
]);
for (const nome of ['barra.html', 'barra.css', 'destaque.html', 'destaque.css']) cpSync(`app/barra/${nome}`, `dist/${nome}`);
