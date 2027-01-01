/** 紹介用の画像（promo.ts）と絵の説明書（guide.ts）で使う、途中の場面 */
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import type { Page } from 'playwright';
import { startBattle } from '../src/core/battle.ts';
import type { GearId } from '../src/core/data/gear.ts';
import type { RelicId } from '../src/core/data/relics.ts';
import { DEFAULT_TUNE } from '../src/core/data/tune.ts';
import { emptyCourse, emptyProgress } from '../src/core/progress.ts';
import { newRun } from '../src/core/run.ts';
import type { Gear, Run } from '../src/core/types.ts';
import { seed, tileAt, waitScreen, won, type Saved } from './play.ts';

/** 画像は、日本語と英語だけ作る */
export type Lang = 'ja' | 'en';
export const LANGS: readonly Lang[] = ['ja', 'en'];

/** 素材のファイルを、HTML に埋め込む形にする */
export const data = (path: string, type: string): string => `data:${type};base64,${readFileSync(join('public/assets', path)).toString('base64')}`;

export const gear = (...list: [GearId, number, number?, number?][]): Gear[] => list.map(([k, max, used = 0, lv = 0], i) => ({ id: i + 1, k, d: max - used, max, up: 0, lv }));

/** 途中の場面を作る。遊んだことのある人の画面なので、初回の説明は出ない */
export function scene(stew: number, relics: RelicId[], f: (r: Run) => void): Saved {
  const run = newRun(11, relics, DEFAULT_TUNE, stew);
  run.style = 'guard';
  f(run);
  run.nextId = 20;
  const counts = Object.fromEntries([...new Set(relics)].map((id) => [id, relics.filter((x) => x === id).length]));
  return { run, progress: { ...emptyProgress(), plays: 9, wins: 6, best: stew, toldExtra: true, codex: ['fang1', 'fang2', 'fang3', 'hide1', 'hide3', 'core1', 'core3', 'mix1', 'mix3'], course: { ...emptyCourse(), style: 'guard', offer: ['guard'], stews: Array.from({ length: stew - 1 }, () => won('fang1')), owned: [...new Set(relics)], equipped: relics, counts } } };
}

export const battle = scene(2, ['fang1', 'hide1'], (r) => {
  startBattle(r, ['wolf', 'turtle']);
  r.fight = 4;
  r.gear = gear(['flame', 5, 1], ['shield', 5, 2], ['bone', 4], ['spike', 5, 1], ['tonic', 5, 3]);
  r.mats = { fang: 2, hide: 1, core: 3 };
  r.heroes[0]!.hp = 31;
});
/** 煮会3の最後の敵 */
export const boss = scene(3, ['fang1', 'hide1'], (r) => {
  startBattle(r, ['dragon']);
  r.fight = 7;
  r.gear = gear(['blaze', 5, 1], ['cinder', 5, 2], ['bone', 4], ['spike', 5, 1], ['blood', 5, 3]);
});
export const camp = scene(2, ['fang1', 'hide1'], (r) => {
  r.phase = 'camp';
  r.fight = 3;
  r.battle = null;
  r.gear = gear(['sword', 4, 3], ['shield', 5, 2], ['wand', 4, 2], ['flame', 5, 1], ['tonic', 5]);
  r.mats = { fang: 3, hide: 2, core: 2 };
  r.heroes[0]!.hp = 27;
});
export const pot = scene(2, ['fang1', 'hide1'], (r) => {
  r.phase = 'pot';
  r.win = true;
  r.battle = null;
  r.mats = { fang: 2, hide: 3, core: 7 };
});
export const endless = scene(6, ['fang1', 'fang1', 'core3', 'hide1', 'mix3'], (r) => {
  r.phase = 'road';
  r.fight = 2;
  r.battle = null;
  r.gear = gear(['blaze', 8, 2, 3], ['needle', 7, 1, 2], ['bone', 6, 2, 3], ['cinder', 6, 0, 1], ['blood', 6, 3, 2]);
  r.mats = { fang: 4, hide: 2, core: 3 };
  r.road = [{ foes: [{ k: 'boar', strong: true }, { k: 'slime' }, { k: 'wolf' }] }, { event: 'oddPot' }];
});

/** 保存した場面を入れて、タイトルを開く */
export async function play(page: Page, url: string, lang: Lang, s: Saved): Promise<{ press: (...ids: string[]) => Promise<void>; until: (want: string) => Promise<void> }> {
  await seed(page, { ...s, settings: { lang, sfx: 0, bgm: 0 } });
  await page.goto(url);
  const until = (want: string) => waitScreen(page, want, 15000);
  await until('Title:');
  const size = page.viewportSize()!;
  const press = async (...ids: string[]) => {
    for (const id of ids) {
      const at = await tileAt(page, id, 15000);
      await page.mouse.click((at[0] / 1920) * size.width, (at[1] / 1080) * size.height);
      await page.waitForTimeout(120);
    }
  };
  return { press, until };
}
