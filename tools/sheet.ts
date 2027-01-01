/**
 * 通しプレイで撮った画像を、並べて数枚にまとめる。目で見る枚数を減らすため。
 * 使い方：node tools/sheet.ts [画像のフォルダ] [名前に含む文字…]
 * 出力は <フォルダ>/sheets/。文字を指定しなければ全部。
 */
import { mkdirSync, readdirSync, readFileSync, rmSync } from 'node:fs';
import { join } from 'node:path';
import { chromium } from 'playwright';
import { headlessShell } from './browser.ts';

const COLS = 3;
const PER_SHEET = 12;
const WIDTH = 1800;

const dir = process.argv[2] ?? 'dist-e2e';
const only = process.argv.slice(3);
const files = readdirSync(dir)
  .filter((f) => f.endsWith('.png') && (!only.length || only.some((o) => f.includes(o))))
  .sort();
const out = join(dir, 'sheets');
rmSync(out, { recursive: true, force: true });
mkdirSync(out, { recursive: true });

const browser = await chromium.launch(headlessShell());
const page = await browser.newPage({ viewport: { width: WIDTH, height: 200 } });
const w = WIDTH / COLS;
for (let i = 0; i * PER_SHEET < files.length; i++) {
  const html = files
    .slice(i * PER_SHEET, (i + 1) * PER_SHEET)
    .map((f) => `<figure style="margin:0;width:${w}px;display:inline-block;vertical-align:top"><img style="width:${w - 6}px;border:3px solid #f0f" src="data:image/png;base64,${readFileSync(join(dir, f)).toString('base64')}"><figcaption style="font:16px monospace;color:#fff">${f}</figcaption></figure>`)
    .join('');
  await page.setContent(`<body style="margin:0;background:#000;font-size:0">${html}</body>`);
  const path = join(out, `${String(i + 1).padStart(2, '0')}.png`);
  await page.screenshot({ path, fullPage: true });
  console.log(path);
}
await browser.close();
