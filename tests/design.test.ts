/** 見た目の決まりのうち、コードを読めば分かる物 */
import { globSync, readFileSync } from 'node:fs';
import { expect, test } from 'vitest';

test('画面のコードに色を直接書かない。色は theme.ts に置く', () => {
  const found = globSync('src/game/**/*.ts')
    .filter((f) => !f.endsWith('theme.ts'))
    .flatMap((f) => (readFileSync(f, 'utf8').match(/0x[0-9a-fA-F]{6}|['"]#[0-9a-fA-F]{3,8}['"]/g) ?? []).map((c) => `${f}: ${c}`));
  expect(found).toEqual([]);
});
