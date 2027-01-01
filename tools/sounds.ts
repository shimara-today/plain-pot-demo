/**
 * 効果音とBGMを、ブラウザで読み込んで測る。耳の代わりではないが、長さ、大きさ、前後の無音が分かる。
 * 使い方：npm run sounds -- [フォルダ]（初めは public/assets）
 */
import { globSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { chromium } from 'playwright';
import { headlessShell } from './browser.ts';

const dir = process.argv[2] ?? 'public/assets';
const files = globSync('**/*.{mp3,ogg,wav}', { cwd: dir }).sort();
if (!files.length) throw new Error(`${dir} に音がない`);

const browser = await chromium.launch(headlessShell());
const page = await browser.newPage();
console.log('| ファイル | 長さ（秒） | 前の無音 | 後の無音 | 最大 | 平均 |\n|---|---|---|---|---|---|');
for (const f of files) {
  const r = await page.evaluate(async (b64) => {
    const bytes = Uint8Array.from(atob(b64), (c) => c.charCodeAt(0));
    const buf = await new OfflineAudioContext(1, 1, 44100).decodeAudioData(bytes.buffer);
    const d = buf.getChannelData(0);
    const loud = (x: number) => Math.abs(x) > 0.005;
    let sum = 0;
    let max = 0;
    for (const x of d) {
      sum += x * x;
      max = Math.max(max, Math.abs(x));
    }
    return { len: buf.duration, head: d.findIndex(loud) / 44100, tail: (d.length - 1 - d.findLastIndex(loud)) / 44100, max, rms: Math.sqrt(sum / d.length) };
  }, readFileSync(join(dir, f)).toString('base64'));
  console.log(`| ${f} | ${[r.len, r.head, r.tail].map((n) => n.toFixed(3)).join(' | ')} | ${r.max.toFixed(2)} | ${r.rms.toFixed(3)} |`);
}
await browser.close();
