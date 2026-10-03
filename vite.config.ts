import { defineConfig } from 'vite';
import { crx } from '@crxjs/vite-plugin';
import manifest from './manifest.config';

export default defineConfig({
  plugins: [crx({ manifest })],
  build: {
    target: 'es2022',
    sourcemap: false,
    rollupOptions: {
      // keep output readable and deterministic
      output: { chunkFileNames: 'assets/[name].js' },
    },
  },
  // crxjs HMR websocket; harmless for production builds
  server: { port: 5173, strictPort: false },
});
