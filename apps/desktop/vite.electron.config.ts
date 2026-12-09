/**
 * Build do processo principal e do preload do aplicativo de desktop (D112):
 * dois arquivos CommonJS em `dist-electron/`, com o código dos pacotes
 * embutido. A exceção é o node-opcua (13.1, D162), que lê arquivos próprios
 * em tempo de execução: fica de fora e vai no pacote como dependência. O
 * preload roda em sandbox e não pode carregar outros arquivos: sai inteiro
 * num só.
 */
import { builtinModules } from 'node:module';
import { defineConfig } from 'vite';

export default defineConfig({
  publicDir: false,
  build: {
    ssr: true,
    target: 'node22',
    outDir: 'dist-electron',
    emptyOutDir: true,
    minify: false,
    rolldownOptions: {
      input: { main: 'electron/main.ts', preload: 'electron/preload.ts' },
      external: ['electron', /^node-opcua/, ...builtinModules, ...builtinModules.map((m) => `node:${m}`)],
      output: { format: 'cjs', entryFileNames: '[name].cjs', chunkFileNames: '[name]-[hash].cjs' },
    },
  },
  ssr: { noExternal: true, external: ['node-opcua'] },
});
