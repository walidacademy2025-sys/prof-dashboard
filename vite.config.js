import { defineConfig, loadEnv } from 'vite';
import react from '@vitejs/plugin-react';

export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, process.cwd(), '');
  return {
    plugins: [react()],
    server: {
      proxy: {
        '/uploads': {
          target: env.VITE_API_URL || 'https://walid-academy.com',
          changeOrigin: true,
        },
      },
    },
  };
});