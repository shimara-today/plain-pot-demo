/**
 * 画面の文章は src/i18n/texts/*.csv に書く。ここで読んで調べ、src/i18n/texts.gen.ts を作る。
 * vite（dev と build）と `node tools/texts.ts` から呼ぶ。
 */
import { readFileSync, writeFileSync } from 'node:fs';

/** 文章の種類。ファイル名でもある */
export const PARTS = ['terms', 'rules', 'ui', 'story'] as const;
export type Part = (typeof PARTS)[number];

export const HEADER = ['名前', '使う場面', 'ja', 'ja監修', 'en', 'en監修'];
/** 監修が済んだ印 */
const CHECKED = '済';

export interface Row {
  part: Part;
  key: string;
  where: string;
  ja: string;
  jaChecked: boolean;
  en: string;
  enChecked: boolean;
}

const OUT = 'src/i18n/texts.gen.ts';
export const pathOf = (part: Part): string => `src/i18n/texts/${part}.csv`;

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
export function readRows(part: Part, text = readFileSync(pathOf(part), 'utf8')): Row[] {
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

/** 中身が変わった時だけ書く（dev で、無駄な読み直しを起こさない） */
export function generateTexts(): void {
  const code = codeOf(readTexts());
  let now = '';
  try {
    now = readFileSync(OUT, 'utf8');
  } catch {
    // まだ作っていない
  }
  if (now !== code) writeFileSync(OUT, code);
}
