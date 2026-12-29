import { defineConfig } from 'vite';

export default defineConfig({
  // itch.io はサブフォルダで配信するので、相対パスが必須
  base: './',
  build: { chunkSizeWarningLimit: 2000 },
});
