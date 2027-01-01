import Phaser from 'phaser';
import type { Intent } from '../../core/battle.ts';
import type { Enemy } from '../../core/types.ts';
import { t } from '../../i18n/index.ts';
import { C, box, label, SIZE } from '../theme.ts';
import { art } from './art.ts';
import { Chip } from './Chip.ts';
import { bindTip } from './tip.ts';
import { Tile } from './Tile.ts';
import { HpBar } from './widgets.ts';

export const ENEMY_W = 440;
export const ENEMY_H = 480;

function intentText(a: Intent): string {
  switch (a.t) {
    case 'attack':
      return a.times ? t('attackTimes', { v: a.v, n: a.times }) : t('attack', { v: a.v });
    case 'bite':
      return t('biteOf', { v: a.v });
    case 'threaten':
      return t('threatenOf', { v: a.v });
    case 'guard':
      return t('guard', { v: a.v });
    case 'charge':
      return t('charge');
  }
}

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
      ring: targeted && live ? C.ink : undefined,
      onTap: live ? onTap : null,
    });
    this.body = art(scene, 0, -62, `enemy_${e.k}`, 160);
    this.bar = new HpBar(scene, -190, 144, 380, e.hp, e.max, C.dim);
    this.hpText = label(scene, 0, 102, `${e.hp}/${e.max}`, { ox: 0.5 });
    this.guard = new Chip(scene, -100, 200, 'block');
    this.weak = new Chip(scene, 100, 200, 'weak');
    const name = t(`enemy.${e.k}`);
    this.tile.add([this.body, label(scene, 0, 50, e.strong ? t('strongName', { name }) : name, { ox: 0.5, size: SIZE.body, color: e.strong ? C.hot : C.ink }), this.hpText, this.bar, this.guard, this.weak]);
    this.setGuard(e.guard);
    this.setWeak(e.weak);
    if (!live) {
      this.tile.setAlpha(0.3);
      return;
    }
    const harm = (intent.t === 'attack' || intent.t === 'bite') && intent.v > 0;
    const next = scene.add.container(0, -190, [
      box(scene, 0, 0, 340, 72, harm ? C.danger : C.deep),
      label(scene, 0, 0, intentText(intent), { ox: 0.5, size: SIZE.body }),
    ]);
    this.tile.add(next);
    // 攻撃と守り以外は、何が起きるかを説明する
    if (intent.t === 'threaten' || intent.t === 'bite' || intent.t === 'charge') {
      next.setSize(340, 90).setInteractive();
      bindTip(scene, next, [t(intent.t), t(`${intent.t}.about`)], true);
      // スマホでは説明を読むための操作なので、狙う敵は変えない（描き直すと説明が消える）
      next.on(Phaser.Input.Events.GAMEOBJECT_POINTER_UP, (p: Phaser.Input.Pointer) => {
        if (!p.wasTouch) onTap();
      });
    }
  }

  setHp(hp: number): void {
    this.bar.set(hp, this.max);
    this.hpText.setText(`${hp}/${this.max}`);
  }

  setGuard(n: number): void {
    this.guard.show(n);
  }

  setWeak(n: number): void {
    this.weak.show(n);
  }
}
