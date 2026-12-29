/** 使う文字だけを抜き出したフォントを public/assets/fonts/ に作る */
import { copyFileSync, readFileSync, writeFileSync } from 'node:fs';
import subsetFont from 'subset-font';
import { usedChars } from './chars.ts';

/** フォントに実際に入っている文字（cmap 表の format 4 と 12 を読む） */
function covered(sfnt: Buffer): Set<number> {
  const has = new Set<number>();
  const tables = sfnt.readUInt16BE(4);
  for (let i = 0; i < tables; i++) {
    const rec = 12 + i * 16;
    if (sfnt.toString('latin1', rec, rec + 4) !== 'cmap') continue;
    const cmap = sfnt.readUInt32BE(rec + 8);
    for (let j = 0; j < sfnt.readUInt16BE(cmap + 2); j++) {
      const t = cmap + sfnt.readUInt32BE(cmap + 4 + j * 8 + 4);
      const format = sfnt.readUInt16BE(t);
      const ranges = format === 4 ? sfnt.readUInt16BE(t + 6) / 2 : format === 12 ? sfnt.readUInt32BE(t + 12) : 0;
      for (let k = 0; k < ranges; k++) {
        const [from, to] =
          format === 4
            ? [sfnt.readUInt16BE(t + 16 + ranges * 2 + k * 2), sfnt.readUInt16BE(t + 14 + k * 2)]
            : [sfnt.readUInt32BE(t + 16 + k * 12), sfnt.readUInt32BE(t + 20 + k * 12)];
        for (let c = from; c <= to; c++) has.add(c);
      }
    }
  }
  return has;
}

const chars = [...usedChars()].sort().join('');
const out = 'public/assets/fonts';
const fonts = [
  ['dela-gothic-one', '400', 'dela_gothic_one'],
  ['zen-kaku-gothic-new', '700', 'zen_kaku_gothic_new'],
] as const;

for (const [pkg, weight, name] of fonts) {
  const dir = `node_modules/@fontsource/${pkg}`;
  const have = new Set<number>();
  // 配布元では、英数字と日本語が別のファイルに分かれている
  for (const part of ['latin', 'japanese']) {
    const src = readFileSync(`${dir}/files/${pkg}-${part}-${weight}-normal.woff2`);
    const font = await subsetFont(src, chars, { targetFormat: 'woff2' });
    writeFileSync(`${out}/${name}_${part}.woff2`, font);
    for (const c of covered(await subsetFont(src, chars, { targetFormat: 'sfnt' }))) have.add(c);
    console.log(name, part, `${(font.length / 1024).toFixed(0)}KB`);
  }
  const missing = [...chars].filter((c) => !have.has(c.codePointAt(0)!));
  if (missing.length) throw new Error(`${name} にない文字：${missing.join(' ')}`);
  copyFileSync(`${dir}/LICENSE`, `${out}/${name}_license.txt`);
}
writeFileSync('tools/font_chars.txt', chars);
