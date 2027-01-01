/**
 * 文章のCSVから、ゲームが読むファイルを作り、訳の抜けと古い訳の数を出す。
 * 使い方：node tools/texts.ts [--strict]　（--strict なら、抜けか古い訳があれば失敗。公開の前に使う）
 */
import { generateTexts } from './textsCsv.ts';

const left = generateTexts().filter((x) => x.missing.length || x.old.length);
console.log('文章のファイルを作りました');
const names = (keys: string[]) => `${keys.length}（${keys.slice(0, 5).join('、')}${keys.length > 5 ? '…' : ''}）`;
for (const { lang, missing, old } of left) console.log(`${lang}：${[missing.length && `訳がない文 ${names(missing)}`, old.length && `古い訳 ${names(old)}`].filter(Boolean).join('、')}。英語で出る`);
if (left.length && process.argv.includes('--strict')) {
  console.error('訳をそろえてから公開する（直し方は docs/DEVELOPMENT.md の「ほかの言語」）');
  process.exitCode = 1;
}
