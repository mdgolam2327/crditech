import { defineConfig } from 'vitest/config';
import react from '@vitejs/plugin-react';
export default defineConfig({
  plugins: [react()],
  build: { cssMinify: false },
  test: { environment: 'jsdom', include: ['tests/**/*.test.{ts,tsx}'] },
});
