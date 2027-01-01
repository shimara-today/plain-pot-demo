/** 見た目の決まりのうち、コードを読めば分かる物 */
import { globSync, readFileSync } from 'node:fs';
import { expect, test } from 'vitest';
import { PALETTE, SIZE } from '../src/game/theme.ts';

test('画面のコードに色を直接書かない。色は theme.ts に置く', () => {
  const found = globSync('src/game/**/*.ts')
    .filter((f) => !f.endsWith('theme.ts'))
    .flatMap((f) => (readFileSync(f, 'utf8').match(/0x[0-9a-fA-F]{6}|['"]#[0-9a-fA-F]{3,8}['"]/g) ?? []).map((c) => `${f}: ${c}`));
  expect(found).toEqual([]);
});

test('仮素材の色は、共通の18色だけ', () => {
  const colors = readFileSync('src/assets/manifest.ts', 'utf8').match(/0x[0-9a-fA-F]{6}/g)!.map(Number);
  expect(PALETTE).toHaveLength(18);
  expect(colors.filter((c) => !(PALETTE as readonly number[]).includes(c))).toEqual([]);
});

test('文字の大きさは theme.ts の SIZE から取り、40未満は使わない', () => {
  const found = globSync('src/game/**/*.ts').flatMap((f) => (readFileSync(f, 'utf8').match(/\bsize: (?:[^,}]*[?:] )?\d+/g) ?? []).map((c) => `${f}: ${c}`));
  expect(found).toEqual([]);
  expect(Math.min(...Object.values(SIZE))).toBeGreaterThanOrEqual(40);
});
