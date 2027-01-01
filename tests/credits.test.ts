import { readFileSync } from 'node:fs';
import { expect, test } from 'vitest';
import { sourcesOf, WORKS } from '../src/assets/credits.ts';
import { ASSETS, SOUNDS } from '../src/assets/manifest.ts';

test('使っている絵と音の作者が、全部クレジットに出る', () => {
  const shown = sourcesOf();
  for (const a of [...ASSETS, ...SOUNDS]) expect(shown.some((s) => s.author === a.author && s.license === a.license && s.origin === a.origin), a.key).toBe(true);
  expect(shown).toEqual([{ author: 'Claude', license: '自作', origin: 'ai', art: true, sound: true }]);
  const free = { ...ASSETS[0]!, author: '作者名', license: 'CC BY 3.0', origin: 'free' as const };
  expect(sourcesOf([...ASSETS, free], SOUNDS)[1]).toEqual({ author: '作者名', license: 'CC BY 3.0', origin: 'free', art: true, sound: false });
});

test('フォントとエンジンの、ライセンスの全文を一緒に配る', () => {
  for (const w of WORKS) expect(readFileSync(`public/assets/${w.file}`, 'utf8'), w.name).toContain(w.author);
  expect(readFileSync('public/assets/licenses/phaser.txt', 'utf8')).toBe(readFileSync('node_modules/phaser/LICENSE.md', 'utf8'));
});
