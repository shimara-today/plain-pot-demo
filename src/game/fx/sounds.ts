import type { SfxKey } from '../../assets/manifest.ts';
import type { GearId } from '../../core/data/gear.ts';
import type { EventOption } from '../../core/data/road.ts';
import type { GameEvent } from '../../core/types.ts';

/** 装備で敵に当てた時の音 */
export const HIT: Record<GearId, SfxKey> = {
  fist: 'sfx_punch',
  sword: 'sfx_slash', leather: 'sfx_slash', tusk: 'sfx_slash', spike: 'sfx_slash', needle: 'sfx_slash', shield: 'sfx_slash',
  flame: 'sfx_fire', flint: 'sfx_fire', blaze: 'sfx_fire', cinder: 'sfx_fire',
  wand: 'sfx_magic', bone: 'sfx_magic', pray: 'sfx_magic',
  tonic: 'sfx_slash', blood: 'sfx_slash',
  keepJar: 'sfx_slash', oddJar: 'sfx_slash',
};

const OPTION: Record<EventOption, SfxKey | null> = {
  fang: null, hide: null, core: null, gather: null, pass: null,
  drink: 'sfx_heal',
  jar: 'sfx_stuff',
  hammer: 'sfx_reforge',
  taste: 'sfx_drink',
};

/** 全体への攻撃は、当たるたびには鳴らさない。傷を与えた音が鳴った後の当たりは黙る */
export const isEcho = (e: GameEvent, before: readonly GameEvent[]): boolean => e.type === 'hit' && before.some((x) => x.type === 'hit' && x.dmg > 0);

/** 起きたことで鳴らす音。used は、直前に使った装備 */
export function soundOf(e: GameEvent, used: GearId = 'fist'): SfxKey | null {
  switch (e.type) {
    case 'hit':
      return e.dmg ? HIT[used] : 'sfx_block';
    case 'enemyAttack':
      return e.dmg ? 'sfx_hurt' : 'sfx_block';
    case 'heal':
      return e.amount ? 'sfx_heal' : null;
    case 'block':
    case 'enemyGuard':
      return 'sfx_block';
    case 'gearBroke':
    case 'usedUp':
      return 'sfx_break';
    case 'thornsUp':
    case 'thorns':
      return 'sfx_thorns';
    case 'weaken':
      return 'sfx_weaken';
    case 'threaten':
    case 'enrage':
      return 'sfx_roar';
    case 'enemyCharge':
      return 'sfx_charge';
    case 'bite':
      return 'sfx_bite';
    case 'revive':
      return 'sfx_revive';
    case 'win':
      return e.boss ? 'sfx_win' : 'sfx_clear';
    case 'lose':
      return 'sfx_lose';
    case 'repaired':
      return e.great ? 'sfx_great' : 'sfx_repair';
    case 'mixed':
      return 'sfx_great';
    case 'reforged':
      return 'sfx_reforge';
    case 'crafted':
      return 'sfx_craft';
    case 'drunk':
      return 'sfx_drink';
    case 'stuffed':
    case 'jarTaken':
      return 'sfx_stuff';
    case 'eventDone':
      return OPTION[e.option];
    // 装備を使う音は、当たった時などに鳴らす
    case 'useGear':
    case 'battleStart':
    case 'eventStart':
    case 'discarded':
    case 'moved':
      return null;
  }
}
