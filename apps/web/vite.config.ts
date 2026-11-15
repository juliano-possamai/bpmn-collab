import { defineConfig } from 'vite';

export default defineConfig({
  server: {
    host: '0.0.0.0',
    allowedHosts: ['web'],
    proxy: {
      '/api': {
        target: 'http://server:3000',
        rewrite: (path) => path.replace(/^\/api/, ''),
      },
      '/collaboration': {
        target: 'ws://server:1234',
        ws: true,
        rewrite: (path) => path.replace(/^\/collaboration/, '/'),
      },
    },
  },
});
