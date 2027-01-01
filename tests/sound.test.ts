import { existsSync } from 'node:fs';
import { expect, test } from 'vitest';
import { SFX_KEYS, SOUNDS } from '../src/assets/manifest.ts';
import type { MatId } from '../src/core/types.ts';
import { memory } from './helpers.ts';
import { isEcho, soundOf } from '../src/game/fx/sounds.ts';
import { createStore, readSettings } from '../src/platform/save.ts';

const have = new Set<string>(SOUNDS.map((s) => s.key));

test('登録した音は、ファイルがあり、作者とライセンスが書かれている', () => {
  for (const a of SOUNDS) {
    expect(existsSync(`public/assets/${a.path}`), a.path).toBe(true);
    expect(a.path, '小文字とアンダースコアだけ').toMatch(/^(sfx|bgm)\/[a-z0-9_]+\.mp3$/);
    expect(a.author && a.license, a.key).toBeTruthy();
  }
  expect(have.size).toBe(SOUNDS.length);
});

test('鳴らす音は、すべて登録されている', () => {
  expect(SFX_KEYS.filter((k) => !have.has(k))).toEqual([]);
});

test('当たった時と防がれた時、煮会に勝った時と途中の戦に勝った時で、音を変える', () => {
  const hit = { type: 'hit', enemyId: 1, guarded: 0, hp: 5, guard: 0 } as const;
  expect(soundOf({ ...hit, dmg: 6 }, 'flame')).toBe('sfx_fire');
  expect(soundOf({ ...hit, dmg: 0 }, 'flame')).toBe('sfx_block');
  const win = { type: 'win', loot: [] as MatId[], hp: 10 } as const;
  expect(soundOf({ ...win, boss: true })).toBe('sfx_win');
  expect(soundOf({ ...win, boss: false })).toBe('sfx_clear');
  expect(soundOf({ type: 'heal', amount: 0, hp: 10 })).toBeNull();
});

test('全体への攻撃で、1体目が防いでも、傷を与えた当たりは鳴らす', () => {
  const hit = (dmg: number) => ({ type: 'hit' as const, enemyId: 1, dmg, guarded: 0, hp: 5, guard: 0 });
  expect(isEcho(hit(4), [hit(0)])).toBe(false);
  expect(isEcho(hit(4), [hit(0), hit(3)])).toBe(true);
  expect(isEcho(hit(0), [])).toBe(false);
});

test('設定は保存でき、読めない値は初期値に戻る', () => {
  const first = { sfx: 2, bgm: 3, shake: true, lang: null };
  expect(readSettings(null)).toEqual(first);
  for (const text of ['{', '5', '[]', '"x"', '{"sfx":9,"bgm":-1,"shake":"no"}', '{"sfx":1.5,"bgm":null}']) expect(readSettings(text), text).toEqual(first);
  // 端末が動きを減らす設定でも、自分で選んだ方に従う
  expect(readSettings(null, false).shake).toBe(false);
  expect(readSettings('{"shake":true}', false).shake).toBe(true);

  const s = memory();
  const store = createStore(() => s);
  // 言語がなかった時の設定も、そのまま読める。知らない言語は、選び直してもらう
  expect(readSettings('{"sfx":1,"bgm":0,"shake":false}')).toEqual({ sfx: 1, bgm: 0, shake: false, lang: null });
  expect(readSettings('{"lang":"xx"}').lang).toBe(null);
  store.saveSettings({ sfx: 0, bgm: 5, shake: false, lang: 'en' });
  expect(store.loadSettings(true)).toEqual({ sfx: 0, bgm: 5, shake: false, lang: 'en' });
});
