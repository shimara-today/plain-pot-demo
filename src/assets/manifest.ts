import type { EnemyId } from '../core/data/enemies.ts';
import type { GearId } from '../core/data/gear.ts';
import type { RelicId } from '../core/data/relics.ts';
import type { EventId } from '../core/data/road.ts';
import type { StyleId } from '../core/data/styles.ts';
import type { MatId, TraitId } from '../core/types.ts';

export type ArtKey =
  | `enemy_${EnemyId}`
  | `gear_${GearId}`
  | `style_${StyleId}`
  | `mat_${MatId}`
  | `trait_${TraitId}`
  | `event_${EventId}`
  | `relic_${RelicId}`
  | 'hero'
  | 'icon_gear'
  | 'bg_forest'
  | 'bg_camp'
  | 'bg_cauldron';

/** 使う絵の記録。クレジット画面と、Steamの生成AI開示にも使う */
export interface Asset {
  key: ArtKey;
  /** public/assets/ からの相対パス */
  path: string;
  origin: 'free' | 'ai' | 'self';
  author: string;
  license: string;
  url: string;
}

/** 絵が決まったら、ここに1件ずつ足す。ない間は PLACEHOLDER で描く */
export const ASSETS: readonly Asset[] = [];

/** 仮素材：色付きの丸と1文字 */
export const PLACEHOLDER: Record<Exclude<ArtKey, `bg_${string}`>, [glyph: string, color: number]> = {
  hero: ['狩', 0xa8e6a1],
  icon_gear: ['歯', 0xb3cbc4],
  enemy_slime: ['粘', 0x7fc8a9],
  enemy_wolf: ['狼', 0xb9c4cf],
  enemy_boar: ['猪', 0xc98f5f],
  enemy_turtle: ['亀', 0x8fb36a],
  enemy_lizard: ['蜥', 0xff8a5c],
  enemy_dragon: ['竜', 0xe0524d],
  gear_sword: ['剣', 0xe6edf2],
  gear_shield: ['盾', 0x9ad0ff],
  gear_wand: ['杖', 0xd6b3ff],
  gear_spike: ['棘', 0x7fd1c7],
  gear_flame: ['炎', 0xff9a5c],
  gear_tonic: ['壺', 0xf3b6c4],
  gear_leather: ['革', 0xd9b38c],
  gear_flint: ['燧', 0xffb37a],
  gear_tusk: ['牙', 0xc7e3ff],
  gear_cinder: ['熾', 0xffa98a],
  gear_bone: ['骨', 0xe9e3d0],
  gear_pray: ['祈', 0xf6e3a8],
  gear_needle: ['針', 0x9fe0d6],
  gear_blaze: ['焔', 0xff7a3c],
  gear_blood: ['血', 0xe86a7a],
  gear_fist: ['拳', 0xf0cfa0],
  style_guard: ['盾', 0x9ad0ff],
  style_blood: ['血', 0xe86a7a],
  style_staff: ['杖', 0xd6b3ff],
  style_smith: ['鎚', 0xc0c8d0],
  style_fist: ['拳', 0xf0cfa0],
  style_last: ['散', 0xffb37a],
  mat_fang: ['牙', 0xf0e6cd],
  mat_hide: ['皮', 0xdba062],
  mat_core: ['核', 0xff6d57],
  trait_sharp: ['鋭', 0xff9a8a],
  trait_hard: ['硬', 0x9ad0ff],
  trait_heal: ['癒', 0xa8e6a1],
  trait_thorn: ['棘', 0x7fd1c7],
  trait_burst: ['弾', 0xffd75e],
  gear_keepJar: ['保', 0xe8c48a],
  gear_oddJar: ['奇', 0xb9a6e0],
  event_peddler: ['商', 0xf0cfa0],
  event_spring: ['泉', 0x9ad0ff],
  event_forge: ['鎚', 0xc0c8d0],
  event_oddPot: ['鍋', 0xc9b8e8],
  relic_fang1: ['佃', 0xf0e6cd],
  relic_fang2: ['腸', 0xf0e6cd],
  relic_fang3: ['酒', 0xf0e6cd],
  relic_hide1: ['凝', 0xdba062],
  relic_hide2: ['弁', 0xdba062],
  relic_hide3: ['膏', 0xdba062],
  relic_core1: ['飴', 0xff6d57],
  relic_core2: ['燻', 0xff6d57],
  relic_core3: ['煮', 0xff6d57],
  relic_mix1: ['雑', 0xc9b8e8],
  relic_mix2: ['味', 0xc9b8e8],
  relic_mix3: ['薬', 0xc9b8e8],
};
