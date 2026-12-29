import Phaser from 'phaser';
import type { Intent } from '../../core/battle.ts';
import type { Enemy } from '../../core/types.ts';
import { t } from '../../i18n/index.ts';
import { C, box, label } from '../theme.ts';
import { art } from './art.ts';
import { Chip } from './Chip.ts';
import { Tile } from './Tile.ts';
import { HpBar } from './widgets.ts';

export const ENEMY_W = 560;
export const ENEMY_H = 480;

export class EnemyView {
  readonly tile: Tile;
  readonly body: Phaser.GameObjects.Container | Phaser.GameObjects.Image;
  private readonly bar: HpBar;
  private readonly hpText: Phaser.GameObjects.Text;
  private readonly guard: Chip;
  private readonly weak: Chip;
  private readonly max: number;

  constructor(scene: Phaser.Scene, x: number, y: number, e: Enemy, intent: Intent, targeted: boolean, onTap: () => void) {
    const live = e.hp > 0;
    this.max = e.max;
    this.tile = new Tile(scene, {
      id: `foe${e.id}`,
      x,
      y,
      w: ENEMY_W,
      h: ENEMY_H,
      color: C.panel,
      ring: targeted && live ? C.hot : undefined,
      onTap: live ? onTap : null,
    });
    this.body = art(scene, 0, -44, `enemy_${e.k}`, 190);
    this.bar = new HpBar(scene, -220, 150, 440, e.hp, e.max, C.hot);
    this.hpText = label(scene, 220, 104, `${e.hp}/${e.max}`, { ox: 1 });
    this.guard = new Chip(scene, -110, 200, 'block');
    this.weak = new Chip(scene, 110, 200, 'weak');
    this.tile.add([this.body, label(scene, -220, 104, t(`enemy.${e.k}`), { size: 44 }), this.hpText, this.bar, this.guard, this.weak]);
    this.setStatus(e.guard, e.weak);
    if (live) {
      const text = intent.t === 'attack' ? t('attack', { v: intent.v }) : intent.t === 'guard' ? t('guard', { v: intent.v }) : t('charge');
      const color = intent.t === 'attack' && intent.v > 0 ? C.danger : C.deep;
      this.tile.add([box(scene, 0, -190, 300, 72, color, 20), label(scene, 0, -190, text, { ox: 0.5, size: 46 })]);
    } else this.tile.setAlpha(0.3);
  }

  setHp(hp: number): void {
    this.bar.set(hp, this.max);
    this.hpText.setText(`${hp}/${this.max}`);
  }

  setStatus(guard: number, weak: number): void {
    this.guard.show(guard);
    this.weak.show(weak);
  }
}
