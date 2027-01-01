import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { expect, test } from 'vitest';
import { readRows } from '../tools/textsCsv.ts';

const page = readFileSync('public/guide/index.html', 'utf8');
const rows = readRows('guide');

test('絵の説明書の画像が、全部ある。使っていない画像もない', () => {
  const used = [...page.matchAll(/<img src="([^"]+)"/g)].map((m) => m[1]!);
  expect(used).toHaveLength(14);
  for (const f of used) expect(existsSync(`public/guide/${f}`), f).toBe(true);
  expect(readdirSync('public/guide').filter((f) => f.endsWith('.png')).sort()).toEqual([...used].sort());
});

test('絵の説明書が、今の文章で作られている（違えば npm run guide）', () => {
  for (const lang of ['ja', 'en'] as const)
    for (const row of rows.filter((r) => r.key !== 'flow.loop'))
      for (const part of row[lang].split(/\{\w+\}/)) expect(page, `${row.key} の ${lang}`).toContain(part);
});
