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
    },
  },
});
