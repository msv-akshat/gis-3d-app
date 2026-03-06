import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import cesium from 'vite-plugin-cesium';

export default defineConfig({
  plugins: [react(), cesium()],
  define: {
    'process.env': {}
  },
  optimizeDeps: {
    include: ['cesium'],
    exclude: []
  },
  build: {
    sourcemap: false,
    chunkSizeWarningLimit: 2000,
  },
  server: {
    port: 3000,
    open: true,
    hmr: {
      overlay: false // Disable error overlay that might cause glitches
    }
  }
});