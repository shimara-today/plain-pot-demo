/** 見た目の決まりのうち、コードを読めば分かる物 */
import { globSync, readFileSync } from 'node:fs';
import { expect, test } from 'vitest';

test('画面のコードに色を直接書かない。色は theme.ts に置く', () => {
  const found = globSync('src/game/**/*.ts')
    .filter((f) => !f.endsWith('theme.ts'))
    .flatMap((f) => (readFileSync(f, 'utf8').match(/0x[0-9a-fA-F]{6}|['"]#[0-9a-fA-F]{3,8}['"]/g) ?? []).map((c) => `${f}: ${c}`));
  expect(found).toEqual([]);
});

test('仮素材の色は、共通の18色だけ', () => {
  const colors = readFileSync('src/assets/manifest.ts', 'utf8').match(/0x[0-9a-fA-F]{6}/g)!.map(Number);
  const palette = [...readFileSync('src/game/theme.ts', 'utf8').split('PALETTE = [')[1]!.split(']')[0]!.matchAll(/0x[0-9a-f]{6}/g)].map(([c]) => Number(c));
  expect(palette).toHaveLength(18);
  expect(colors.filter((c) => !palette.includes(c))).toEqual([]);
});

test('文字の大きさは theme.ts の SIZE から取り、40未満は使わない', () => {
  const found = globSync('src/game/**/*.ts').flatMap((f) => (readFileSync(f, 'utf8').match(/\bsize: (?:[^,}]*[?:] )?\d+/g) ?? []).map((c) => `${f}: ${c}`));
  expect(found).toEqual([]);
  const sizes = [...readFileSync('src/game/theme.ts', 'utf8').split('SIZE = {')[1]!.split('}')[0]!.matchAll(/: (\d+),/g)].map(([, n]) => Number(n));
  expect(Math.min(...sizes)).toBeGreaterThanOrEqual(40);
});
