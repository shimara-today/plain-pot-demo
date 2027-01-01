import { existsSync } from 'node:fs';
import { expect, test } from 'vitest';
import { SFX_KEYS, SOUNDS, STAND_IN } from '../src/assets/manifest.ts';
import { GEAR_IDS } from '../src/core/data/gear.ts';
import type { MatId } from '../src/core/types.ts';
import { HIT, soundOf } from '../src/game/fx/sounds.ts';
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

test('代わりの音は、登録済みの音。2段はたどらない', () => {
  for (const [key, to] of Object.entries(STAND_IN)) expect(have.has(to), `${key} → ${to}`).toBe(true);
});

test('まだない音は、代わりがあるか、無音と決めた物だけ', () => {
  const silent = SFX_KEYS.filter((k) => !have.has(k) && !STAND_IN[k]);
  const decided = ['sfx_down', 'sfx_weaken', 'sfx_clear', 'sfx_title'];
  expect(silent.filter((k) => !decided.includes(k))).toEqual([]);
});

test('攻撃の音は、どの装備でも鳴る', () => {
  for (const k of GEAR_IDS) expect(have.has(HIT[k]) || !!STAND_IN[HIT[k]], k).toBe(true);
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

test('設定は保存でき、読めない値は初期値に戻る', () => {
  const first = { sfx: 3, bgm: 3, shake: true };
  expect(readSettings(null)).toEqual(first);
  for (const text of ['{', '5', '[]', '"x"', '{"sfx":9,"bgm":-1,"shake":"no"}', '{"sfx":1.5,"bgm":null}']) expect(readSettings(text), text).toEqual(first);
  // 端末が動きを減らす設定でも、自分で選んだ方に従う
  expect(readSettings(null, false).shake).toBe(false);
  expect(readSettings('{"shake":true}', false).shake).toBe(true);

  const box = new Map<string, string>();
  const store = createStore(() => ({ getItem: (k) => box.get(k) ?? null, setItem: (k, v) => void box.set(k, v), removeItem: (k) => void box.delete(k) }));
  store.saveSettings({ sfx: 0, bgm: 5, shake: false });
  expect(store.loadSettings(true)).toEqual({ sfx: 0, bgm: 5, shake: false });
});
