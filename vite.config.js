import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

const SECURITY_HEADERS = {
  'X-Content-Type-Options': 'nosniff',
  'X-Frame-Options': 'DENY',
  'Referrer-Policy': 'strict-origin-when-cross-origin',
};

export default defineConfig({
  plugins: [react()],
  server: {
    cors: { origin: false },
    headers: SECURITY_HEADERS,
  },
  preview: {
    cors: { origin: false },
    headers: SECURITY_HEADERS,
  },
});
