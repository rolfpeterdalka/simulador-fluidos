import react from '@vitejs/plugin-react';
import { defineConfig } from 'vite';

export default defineConfig({
  plugins: [react()],
  server: { port: 5173, strictPort: true },
  worker: { format: 'es' },
  // Carregado do disco (desktop) ou uma vez (navegador): o pacote grande não pesa.
  build: { chunkSizeWarningLimit: 6000 },
});
