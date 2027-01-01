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
  | 'icon_brew'
  | 'icon_pot'
  | 'bg_forest'
  | 'bg_camp'
  | 'bg_cauldron';

export const SFX_KEYS = [
  'sfx_tap', 'sfx_slash', 'sfx_fire', 'sfx_magic', 'sfx_punch', 'sfx_down', 'sfx_block', 'sfx_thorns', 'sfx_heal', 'sfx_hurt', 'sfx_bite', 'sfx_roar', 'sfx_charge', 'sfx_weaken',
  'sfx_revive', 'sfx_break', 'sfx_clear', 'sfx_win', 'sfx_lose', 'sfx_repair', 'sfx_great', 'sfx_reforge', 'sfx_craft', 'sfx_drink', 'sfx_stuff', 'sfx_brew', 'sfx_relic', 'sfx_title',
] as const;
export type SfxKey = (typeof SFX_KEYS)[number];
export type BgmKey = 'bgm_hunt' | 'bgm_boss';

/** 使う素材の記録。クレジット画面と、Steamの生成AI開示にも使う */
export interface Asset<K extends string = ArtKey> {
  key: K;
  /** public/assets/ からの相対パス */
  path: string;
  origin: 'free' | 'ai' | 'self';
  author: string;
  license: string;
  url: string;
}

/** コードで作った、仮の絵と音 */
const made = <K extends ArtKey | SfxKey | BgmKey>(key: K, path: string): Asset<K> => ({ key, path, origin: 'ai', author: 'Claude', license: '自作の仮素材', url: '' });

/** 絵が決まったら、ここに1件ずつ足す。ない間は PLACEHOLDER で描く */
export const ASSETS: readonly Asset[] = [
  made('icon_pot', 'icons/pot.png'),
  made('icon_gear', 'icons/gear.png'),
  made('icon_brew', 'icons/brew.png'),
];

/** 使う音。SFX_KEYS の音は、すべてここに登録する */
export const SOUNDS: readonly Asset<SfxKey | BgmKey>[] = [
  made('sfx_tap', 'sfx/tap.mp3'),
  made('sfx_slash', 'sfx/slash.mp3'),
  made('sfx_fire', 'sfx/fire.mp3'),
  made('sfx_magic', 'sfx/magic.mp3'),
  made('sfx_block', 'sfx/block.mp3'),
  made('sfx_thorns', 'sfx/thorns.mp3'),
  made('sfx_heal', 'sfx/heal.mp3'),
  made('sfx_hurt', 'sfx/hurt.mp3'),
  made('sfx_bite', 'sfx/bite.mp3'),
  made('sfx_roar', 'sfx/roar.mp3'),
  made('sfx_break', 'sfx/break.mp3'),
  made('sfx_win', 'sfx/win.mp3'),
  made('sfx_lose', 'sfx/lose.mp3'),
  made('sfx_repair', 'sfx/repair.mp3'),
  made('sfx_reforge', 'sfx/reforge.mp3'),
  made('sfx_craft', 'sfx/craft.mp3'),
  made('sfx_brew', 'sfx/brew.mp3'),
  made('sfx_relic', 'sfx/relic.mp3'),
  made('sfx_punch', 'sfx/punch.mp3'),
  made('sfx_down', 'sfx/down.mp3'),
  made('sfx_clear', 'sfx/clear.mp3'),
  made('sfx_great', 'sfx/great.mp3'),
  made('sfx_drink', 'sfx/drink.mp3'),
  made('sfx_stuff', 'sfx/stuff.mp3'),
  made('sfx_weaken', 'sfx/weaken.mp3'),
  made('sfx_charge', 'sfx/charge.mp3'),
  made('sfx_revive', 'sfx/revive.mp3'),
  made('sfx_title', 'sfx/title.mp3'),
  made('bgm_hunt', 'bgm/hunt.mp3'),
  made('bgm_boss', 'bgm/boss.mp3'),
];

/** 仮素材：色付きの丸と1文字 */
export const PLACEHOLDER: Record<Exclude<ArtKey, `bg_${string}`>, [glyph: string, color: number]> = {
  hero: ['狩', 0xc9d0c4],
  icon_gear: ['歯', 0xc9d0c4],
  icon_brew: ['汁', 0xa88ae0],
  icon_pot: ['釜', 0xc9d0c4],
  enemy_slime: ['粘', 0x55b59a],
  enemy_wolf: ['狼', 0xc9d0c4],
  enemy_boar: ['猪', 0xdba062],
  enemy_turtle: ['亀', 0x9aad4a],
  enemy_lizard: ['蜥', 0xff8a70],
  enemy_dragon: ['竜', 0xd8504a],
  gear_sword: ['剣', 0xf8f1dc],
  gear_shield: ['盾', 0x9ec9f5],
  gear_wand: ['杖', 0xc9d0c4],
  gear_spike: ['棘', 0x9ec9f5],
  gear_flame: ['炎', 0xff8a70],
  gear_tonic: ['壺', 0xc9d0c4],
  gear_leather: ['革', 0xdba062],
  gear_flint: ['燧', 0xdba062],
  gear_tusk: ['牙', 0x9ec9f5],
  gear_cinder: ['熾', 0xff8a70],
  gear_bone: ['骨', 0xf8f1dc],
  gear_pray: ['祈', 0xf8f1dc],
  gear_needle: ['針', 0x9ec9f5],
  gear_blaze: ['焔', 0xff8a70],
  gear_blood: ['血', 0xff8a70],
  gear_fist: ['拳', 0xc9d0c4],
  style_guard: ['盾', 0x9ec9f5],
  style_blood: ['血', 0xff8a70],
  style_staff: ['杖', 0xc9d0c4],
  style_smith: ['鎚', 0xc9d0c4],
  style_fist: ['拳', 0xc9d0c4],
  style_last: ['散', 0xdba062],
  mat_fang: ['牙', 0xf8f1dc],
  mat_hide: ['皮', 0xdba062],
  mat_core: ['核', 0xff8a70],
  trait_sharp: ['鋭', 0xff8a70],
  trait_hard: ['硬', 0x9ec9f5],
  trait_heal: ['癒', 0xc9d0c4],
  trait_thorn: ['棘', 0x9ec9f5],
  trait_burst: ['弾', 0xf2c23a],
  gear_keepJar: ['保', 0xdba062],
  gear_oddJar: ['奇', 0xa88ae0],
  event_peddler: ['商', 0xc9d0c4],
  event_spring: ['泉', 0x9ec9f5],
  event_forge: ['鎚', 0xc9d0c4],
  event_oddPot: ['鍋', 0xc9d0c4],
  relic_fang1: ['佃', 0xf8f1dc],
  relic_fang2: ['腸', 0xf8f1dc],
  relic_fang3: ['酒', 0xf8f1dc],
  relic_hide1: ['凝', 0xdba062],
  relic_hide2: ['弁', 0xdba062],
  relic_hide3: ['膏', 0xdba062],
  relic_core1: ['飴', 0xff8a70],
  relic_core2: ['燻', 0xff8a70],
  relic_core3: ['煮', 0xff8a70],
  relic_mix1: ['雑', 0xc9d0c4],
  relic_mix2: ['味', 0xc9d0c4],
  relic_mix3: ['薬', 0xc9d0c4],
};
