import {defineConfig} from 'vite-plus';
import react from '@vitejs/plugin-react';
import {devPolicyHeaders} from '../../scripts/content-security-policy.ts';

export default defineConfig({
  plugins: [react()],
  resolve: {
    tsconfigPaths: true,
  },
  server: {
    port: 5173,
    strictPort: true,
    headers: devPolicyHeaders(),
  },
  test: {
    name: 'web',
    root: import.meta.dirname,
    environment: 'jsdom',
    include: ['tests/**/*.spec.{ts,tsx}'],
    setupFiles: ['tests/setup.ts'],
  },
});
