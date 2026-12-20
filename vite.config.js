import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

export default defineConfig({
  plugins: [react()],
  test: {
    include: ['tests/**/*.test.jsx', 'tests/**/*.unit.test.js'],
    environment: 'jsdom',
    setupFiles: ['tests/setup.js'],
    globals: true,
  },
});
