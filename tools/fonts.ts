/** 使う文字だけを抜き出したフォントを public/assets/fonts/ に作る */
import { copyFileSync, readFileSync, writeFileSync } from 'node:fs';
import subsetFont from 'subset-font';
import { charLines, usedChars } from './chars.ts';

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

const out = 'public/assets/fonts';
const sets = usedChars();

/** 配布元のファイルから、使う字だけを抜き出して1つのフォントにする。入った字を返す */
async function cut(pkg: string, part: string, weight: string, chars: string, name: string): Promise<Set<number>> {
  const src = readFileSync(`node_modules/@fontsource/${pkg}/files/${pkg}-${part}-${weight}-normal.woff2`);
  const font = await subsetFont(src, chars, { targetFormat: 'woff2' });
  writeFileSync(`${out}/${name}.woff2`, font);
  console.log(name, `${(font.length / 1024).toFixed(0)}KB`);
  return covered(await subsetFont(src, chars, { targetFormat: 'sfnt' }));
}
const need = (name: string, chars: string, ...have: Set<number>[]) => {
  const missing = [...chars].filter((c) => !have.some((h) => h.has(c.codePointAt(0)!)));
  if (missing.length) throw new Error(`${name} にない文字：${missing.join(' ')}`);
};
const all = (k: keyof typeof sets) => [...sets[k]].sort().join('');

const fonts = [
  ['dela-gothic-one', '400', 'dela_gothic_one', '900'],
  ['zen-kaku-gothic-new', '700', 'zen_kaku_gothic_new', '700'],
] as const;
/** 中国語と韓国語の字は、Noto から取る。太さは、見出しと本文の書体に近い物 */
const NOTO = [
  ['zh_hans', 'noto-sans-sc', 'chinese-simplified'],
  ['zh_hant', 'noto-sans-tc', 'chinese-traditional'],
  ['ko', 'noto-sans-kr', 'korean'],
] as const;

for (const [pkg, weight, name, noto] of fonts) {
  const wide = all('latin') + all('ja');
  // 配布元では、英数字と日本語が別のファイルに分かれている。片方にない記号は、もう片方にある
  need(name, wide, await cut(pkg, 'latin', weight, wide, `${name}_latin`), await cut(pkg, 'japanese', weight, wide, `${name}_ja`));
  for (const [lang, from, part] of NOTO) if (sets[lang].size) need(`${name}_${lang}`, all(lang), await cut(from, part, noto, all(lang), `${name}_${lang}`));
  copyFileSync(`node_modules/@fontsource/${pkg}/LICENSE`, `${out}/${name}_license.txt`);
}
need('names', all('names'), await cut('noto-sans-sc', 'chinese-simplified', '700', all('names'), 'names_cjk'), await cut('noto-sans-kr', 'korean', '700', all('names'), 'names_ko'));
for (const [, from] of NOTO) copyFileSync(`node_modules/@fontsource/${from}/LICENSE`, `${out}/${from.replaceAll('-', '_')}_license.txt`);
writeFileSync('tools/font_chars.txt', charLines(sets));
