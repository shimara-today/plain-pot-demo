import { existsSync, readFileSync } from 'node:fs';
import { expect, test } from 'vitest';
import { ASSETS, PLACEHOLDER } from '../src/assets/manifest.ts';
import { usedChars } from '../tools/chars.ts';

test('登録した絵は、ファイルがあり、作者とライセンスが書かれている', () => {
  for (const a of ASSETS) {
    expect(existsSync(`public/assets/${a.path}`), a.path).toBe(true);
    expect(a.path, '小文字とアンダースコアだけ').toMatch(/^[a-z0-9_/.]+$/);
    expect(a.author && a.license, a.key).toBeTruthy();
  }
  expect(new Set(ASSETS.map((a) => a.key)).size).toBe(ASSETS.length);
});

test('仮素材は1文字', () => {
  for (const [glyph] of Object.values(PLACEHOLDER)) expect([...glyph]).toHaveLength(1);
});

test('使う文字がすべてフォントに入っている（なければ npm run fonts）', () => {
  const have = new Set(readFileSync('tools/font_chars.txt', 'utf8'));
  expect([...usedChars()].filter((c) => !have.has(c))).toEqual([]);
});
