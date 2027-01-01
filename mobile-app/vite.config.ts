import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

const backendTarget = process.env.FIELDTWIN_API_ORIGIN || ['http:', '', '127.0.0.1:18080'].join('/');

export default defineConfig({
  plugins: [react()],
  server: {
    port: 5181,
    strictPort: true,
    host: '127.0.0.1',
    proxy: {
      '/api': {
        target: backendTarget,
        changeOrigin: true,
      },
    },
  },
  preview: {
    port: 5181,
    strictPort: true,
    host: '127.0.0.1',
    proxy: {
      '/api': {
        target: backendTarget,
        changeOrigin: true,
      },
    },
  },
});
