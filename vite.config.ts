import { defineConfig, type Plugin } from 'vite';
import { generateTexts } from './tools/textsCsv.ts';

/** 文章のCSVから texts.gen.ts を作る。dev の間は、CSVを保存するたびに作り直す */
const texts = (): Plugin => ({
  name: 'texts',
  buildStart: () => void generateTexts(),
  configureServer(server) {
    const update = (file: string) => {
      if (!file.endsWith('.csv')) return;
      try {
        generateTexts();
      } catch (e) {
        // 書きかけのCSVで止まらないように、知らせるだけにする
        server.config.logger.error(String(e));
      }
    };
    server.watcher.on('change', update).on('add', update);
  },
});

export default defineConfig({
  // itch.io はサブフォルダで配信するので、相対パスが必須
  base: './',
  build: { chunkSizeWarningLimit: 2000 },
  plugins: [texts()],
});
