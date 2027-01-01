/**
 * 訳を足す、直す。
 * 使い方：node tools/translate.ts <言語>　　　　訳がない文と古い訳を、名前、日本語、英語の順に出す
 * 　　　　node tools/translate.ts <言語> <ファイル>　「名前<タブ>訳」を1行ずつ書いたファイルを取り込む。改行は \n と書く
 * 　　　　node tools/translate.ts <言語|all> --keep <名前…>　英語だけを直した時に、今の訳のままでよいと認める
 */
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname } from 'node:path';
import { EXTRA_LANGS, type ExtraLang } from '../src/i18n/langs.ts';
import { LANG_HEADER, langPathOf, matchLang, readLang, readTexts, wrongIn, type Translation } from './textsCsv.ts';

const [name, file, ...keys] = process.argv.slice(2);
const langs = EXTRA_LANGS.filter((x) => x === name || (name === 'all' && file === '--keep'));
if (!langs.length) throw new Error(`言語は ${EXTRA_LANGS.join('、')} のどれか`);
const rows = readTexts();

/** 並びは、元のCSVと同じにする。なくなった文の行は消す */
function save(lang: ExtraLang, now: ReadonlyMap<string, Translation>): void {
  const cell = (s: string) => (/[",\n]/.test(s) ? `"${s.replaceAll('"', '""')}"` : s);
  const lines = rows.flatMap(({ key }) => {
    const x = now.get(key);
    return x ? [[key, x.from, x.text, x.checked ? '済' : ''].map(cell).join()] : [];
  });
  mkdirSync(dirname(langPathOf(lang)), { recursive: true });
  writeFileSync(langPathOf(lang), [LANG_HEADER.join(), ...lines, ''].join('\n'));
}

for (const lang of langs) {
  const now = new Map(readLang(lang).map((x) => [x.key, x]));

  if (!file) {
    const { missing, old } = matchLang(rows, [...now.values()], langPathOf(lang));
    const flat = (s: string) => s.replaceAll('\n', '\\n');
    for (const r of rows) if (missing.includes(r.key) || old.includes(r.key)) console.log([r.key, flat(r.ja), flat(r.en)].join('\t'));
  } else if (file === '--keep') {
    for (const key of keys) {
      const [row, x] = [rows.find((r) => r.key === key), now.get(key)];
      if (!row || !x) throw new Error(`${lang} に ${key} の訳がない`);
      now.set(key, { ...x, from: row.en });
    }
    save(lang, now);
  } else {
    const given = readFileSync(file, 'utf8').split('\n').filter(Boolean).map((line) => line.split('\t') as [string, string]);
    const wrong: string[] = [];
    for (const [key, raw = ''] of given) {
      const row = rows.find((r) => r.key === key);
      const text = raw.replaceAll('\\n', '\n');
      const why = !row ? 'この名前の文はない' : !text ? '訳が空' : wrongIn(row, text);
      if (why) wrong.push(`${key}：${why}`);
      else now.set(key, { key, from: row!.en, text, checked: now.get(key)?.text === text && now.get(key)!.checked });
    }
    if (wrong.length) throw new Error(`取り込まない\n${wrong.join('\n')}`);
    save(lang, now);
    console.log(`${lang}：${given.length}行を取り込みました`);
  }
}
