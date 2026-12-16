import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';

export default defineConfig({
  plugins: [react(), tailwindcss()],
  // Allow temporary tunnel hostnames for public previews.
  server: { allowedHosts: ['.trycloudflare.com', '.pinggy-free.link', '.pinggy.net', '.serveousercontent.com', '.lhr.life'] },
  preview: { allowedHosts: ['.trycloudflare.com', '.pinggy-free.link', '.pinggy.net', '.serveousercontent.com', '.lhr.life'] },
});
