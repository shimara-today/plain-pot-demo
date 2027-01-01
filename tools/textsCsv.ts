/**
 * 画面の文章は src/i18n/texts/*.csv に書く。ここで読んで調べ、src/i18n/texts.gen.ts を作る。
 * 日本語と英語のほかの言語は texts/lang/*.csv に訳を置き、言語ごとに lang/*.gen.ts を作る。
 * vite（dev と build）と `node tools/texts.ts` から呼ぶ。
 */
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { EXTRA_LANGS, type ExtraLang } from '../src/i18n/langs.ts';

/** 文章の種類。ファイル名でもある。絵の説明書の文章（guide.csv）は画像に描くだけなので、ここに入れない */
export const PARTS = ['terms', 'rules', 'ui', 'story'] as const;
export type Part = (typeof PARTS)[number];

export const HEADER = ['名前', '使う場面', 'ja', 'ja監修', 'en', 'en監修'];
/** 監修が済んだ印 */
const CHECKED = '済';

export interface Row {
  part: Part | 'guide';
  key: string;
  where: string;
  ja: string;
  jaChecked: boolean;
  en: string;
  enChecked: boolean;
}

const OUT = 'src/i18n/texts.gen.ts';
export const pathOf = (part: Row['part']): string => `src/i18n/texts/${part}.csv`;

/** 表計算ソフトが出す形（引用符、引用符の中の改行、BOM、CRLF）を読む */
export function parseCsv(text: string): string[][] {
  const rows: string[][] = [];
  let row: string[] = [];
  let cell = '';
  let quoted = false;
  const s = text.replace(/^\uFEFF/, '').replace(/\r\n?/g, '\n');
  for (let i = 0; i < s.length; i++) {
    const c = s[i]!;
    if (quoted) {
      if (c !== '"') cell += c;
      else if (s[i + 1] === '"') cell += s[++i];
      else quoted = false;
    } else if (c === '"' && !cell) quoted = true;
    else if (c === ',' || c === '\n') {
      row.push(cell);
      cell = '';
      if (c === '\n') {
        rows.push(row);
        row = [];
      }
    } else cell += c;
  }
  if (quoted) throw new Error('閉じていない " があります');
  if (cell || row.length) rows.push([...row, cell]);
  return rows;
}

/** 1つのCSVを読む。形がおかしければ、ファイル名と行を付けて投げる */
export function readRows(part: Row['part'], text = readFileSync(pathOf(part), 'utf8')): Row[] {
  const fail = (line: number, why: string): never => {
    throw new Error(`${pathOf(part)} の${line}行目：${why}`);
  };
  const [header = [], ...body] = parseCsv(text);
  if (header.join() !== HEADER.join()) fail(1, `見出しは「${HEADER.join()}」にする`);
  return body.flatMap((cells, i) => {
    const line = i + 2;
    // 空けてある行は読み飛ばす
    if (cells.every((c) => !c)) return [];
    if (cells.slice(HEADER.length).some(Boolean)) fail(line, '列が多い（, を含む文は " で囲む）');
    const [key = '', where = '', ja = '', jaMark = '', en = '', enMark = ''] = cells;
    if (!/^[\w.]+$/.test(key)) fail(line, `名前「${key}」は英数字と . _ だけにする`);
    if (!where) fail(line, `${key} の「使う場面」がない`);
    if (!ja) fail(line, `${key} の ja が空`);
    for (const mark of [jaMark, enMark]) if (mark && mark !== CHECKED) fail(line, `監修の列は、空か「${CHECKED}」にする（今は「${mark}」）`);
    return [{ part, key, where, ja, jaChecked: !!jaMark, en, enChecked: !!enMark }];
  });
}

export function readTexts(): Row[] {
  const rows = PARTS.flatMap((part) => readRows(part));
  const seen = new Set<string>();
  for (const { part, key } of rows) {
    if (seen.has(key)) throw new Error(`${pathOf(part)}：名前 ${key} が2回ある`);
    seen.add(key);
  }
  const untold = rows.filter((r) => !r.en).map((r) => r.key);
  if (untold.length) throw new Error(`en が空：${untold.join('、')}`);
  return rows;
}

/** 型が文章の中身まで分かるように、as const で書き出す */
export function codeOf(rows: readonly Row[]): string {
  const table = (lang: 'ja' | 'en') => [`export const ${lang} = {`, ...rows.map((r) => `  ${JSON.stringify(r.key)}: ${JSON.stringify(r[lang])},`), '} as const;'];
  return ['// src/i18n/texts/*.csv から自動で作る。直接は直さない（npm run texts）', ...table('ja'), ...table('en'), ''].join('\n');
}

export const LANG_HEADER = ['名前', '元の文（en）', '訳', '監修'];
export const langPathOf = (lang: ExtraLang): string => `src/i18n/texts/lang/${lang}.csv`;

export interface Translation {
  key: string;
  /** 訳した時の英語。今の英語と違えば、訳が古い */
  from: string;
  text: string;
  checked: boolean;
}
/** 1つの言語の訳。役に立たない行（なくなった文、古い訳）も、そのまま返す */
export function readLang(lang: ExtraLang, csv = existsSync(langPathOf(lang)) ? readFileSync(langPathOf(lang), 'utf8') : LANG_HEADER.join()): Translation[] {
  const [header = [], ...body] = parseCsv(csv);
  const fail = (line: number, why: string): never => {
    throw new Error(`${langPathOf(lang)} の${line}行目：${why}`);
  };
  if (header.join() !== LANG_HEADER.join()) fail(1, `見出しは「${LANG_HEADER.join()}」にする`);
  const seen = new Set<string>();
  return body.flatMap((cells, i) => {
    if (cells.every((c) => !c)) return [];
    const [key = '', from = '', text = '', mark = ''] = cells;
    if (cells.slice(LANG_HEADER.length).some(Boolean)) fail(i + 2, '列が多い（, を含む文は " で囲む）');
    if (!key || seen.has(key)) fail(i + 2, `名前「${key}」が空か、2回ある`);
    if (mark && mark !== CHECKED) fail(i + 2, `監修の列は、空か「${CHECKED}」にする（今は「${mark}」）`);
    seen.add(key);
    return [{ key, from, text, checked: !!mark }];
  });
}

const holes = (s: string): string => [...s.matchAll(/\{(\w+)\}/g)].map((m) => m[1]).sort().join();
const termsIn = (s: string): string[] => [...s.matchAll(/\[([^\]]*)\]/g)].map((m) => m[1]!);
/** 訳の形の誤り。なければ空。{名前} は元の文と同じだけ、[用語] は日本語か英語の文にある物だけを使える */
export function wrongIn({ ja, en }: Row, text: string): string {
  if (holes(text) !== holes(en)) return `{名前} が元の文と違う（${holes(text)} と ${holes(en)}）`;
  const known = termsIn(ja + en);
  const extra = termsIn(text).filter((x) => !known.includes(x));
  if (extra.length) return `元の文にない用語 [${extra.join('] [')}]`;
  if (/[{}[\]]/.test(text.replace(/\{\w+\}/g, '').replace(/\[[\w.]+\]/g, ''))) return 'かっこの形が崩れている';
  return '';
}

/** 今の文と訳を突き合わせる。使える訳と、訳がない文、古い訳に分ける。古い訳は使わず、英語で出す */
export function matchLang(rows: readonly Row[], found: readonly Translation[], name = ''): { fresh: Map<string, string>; missing: string[]; old: string[] } {
  const by = new Map(found.map((x) => [x.key, x]));
  const fresh = new Map<string, string>();
  const missing: string[] = [];
  const old: string[] = [];
  for (const row of rows) {
    const got = by.get(row.key);
    if (!got?.text) missing.push(row.key);
    else if (got.from !== row.en) old.push(row.key);
    else {
      const wrong = wrongIn(row, got.text);
      if (wrong) throw new Error(`${name} の ${row.key}：${wrong}`);
      fresh.set(row.key, got.text);
    }
  }
  for (const { key } of found) if (!rows.some((r) => r.key === key)) old.push(key);
  return { fresh, missing, old };
}

/** 中身が変わった時だけ書く（dev で、無駄な読み直しを起こさない） */
function writeNew(path: string, code: string): void {
  if (!existsSync(path) || readFileSync(path, 'utf8') !== code) writeFileSync(path, code);
}

/** 全部の言語の文章を書き出す。言語ごとの、訳がない文と古い訳の名前を返す */
export function generateTexts(): { lang: ExtraLang; missing: string[]; old: string[] }[] {
  const rows = readTexts();
  writeNew(OUT, codeOf(rows));
  mkdirSync('src/i18n/lang', { recursive: true });
  return EXTRA_LANGS.map((lang) => {
    const { fresh, ...left } = matchLang(rows, readLang(lang), langPathOf(lang));
    const lines = [...fresh].map(([k, v]) => `  ${JSON.stringify(k)}: ${JSON.stringify(v)},`);
    writeNew(`src/i18n/lang/${lang}.gen.ts`, [`// ${langPathOf(lang)} から自動で作る。直接は直さない（npm run texts）`, 'export const texts = {', ...lines, '};', ''].join('\n'));
    return { lang, ...left };
  });
}
