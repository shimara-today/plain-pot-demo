import Phaser from 'phaser';
import type { Intent } from '../../core/battle.ts';
import { ENEMIES } from '../../core/data/enemies.ts';
import type { Enemy } from '../../core/types.ts';
import { t } from '../../i18n/index.ts';
import { C, box, css, label, SIZE } from '../theme.ts';
import { art } from './art.ts';
import { Chip } from './Chip.ts';
import { bindTip } from './tip.ts';
import { Tile } from './Tile.ts';
import { arrow, HpBar } from './widgets.ts';
import { enemyName } from './words.ts';

export const ENEMY_W = 440;
export const ENEMY_H = 464;
/** 敵の絵の中心。札の中心から測る */
export const ENEMY_BODY_Y = -30;
/** 絵の大きさ。ボスだけ、少し大きい */
const BODY = { normal: 192, boss: 224 };
const HP_Y = 194;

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

/** 背景の上に直接置く文字。暗い縁を付けて読めるようにする */
const onBack = (text: Phaser.GameObjects.Text): Phaser.GameObjects.Text => text.setStroke(css(C.deep), 12);

/** 狙っている敵を示す、四隅の枠 */
function corners(scene: Phaser.Scene): Phaser.GameObjects.Rectangle[] {
  const [w, h, long, thick] = [ENEMY_W / 2 - 6, ENEMY_H / 2 - 4, 46, 9];
  return [[-1, -1], [1, -1], [-1, 1], [1, 1]].flatMap(([a, b]) => [
    scene.add.rectangle(a! * (w - long / 2), b! * h, long, thick, C.ink),
    scene.add.rectangle(a! * (w - thick / 2), b! * (h - long / 2), thick, long + thick, C.ink),
  ]);
}

export class EnemyView {
  readonly tile: Tile;
  readonly body: Phaser.GameObjects.Container | Phaser.GameObjects.Image;
  private readonly bar: HpBar;
  private readonly hpText: Phaser.GameObjects.Text;
  /** 選んだ装備で減った後の体力 */
  private readonly after: Phaser.GameObjects.Container;
  private readonly guard: Chip;
  private readonly weak: Chip;
  private readonly max: number;

  constructor(scene: Phaser.Scene, x: number, y: number, e: Enemy, intent: Intent, targeted: boolean, onTap: () => void, left = e.hp) {
    const live = e.hp > 0;
    this.max = e.max;
    this.tile = new Tile(scene, {
      id: `foe${e.id}`,
      x,
      y,
      w: ENEMY_W,
      h: ENEMY_H,
      bare: true,
      onTap: live ? onTap : null,
    });
    const size = ENEMIES[e.k].boss ? BODY.boss : BODY.normal;
    this.body = art(scene, 0, ENEMY_BODY_Y, `enemy_${e.k}`, size);
    this.bar = new HpBar(scene, -180, 148, 360, e.hp, e.max, C.dim, 28, C.ink);
    this.bar.set(e.hp, e.max, left);
    this.hpText = onBack(label(scene, 0, HP_Y, `${e.hp}/${e.max}`, { ox: 0.5 }));
    this.after = this.forecast(scene, e.hp, left);
    this.hpText.setVisible(!this.after.visible);
    this.guard = new Chip(scene, -154, -30, 'block', true);
    this.weak = new Chip(scene, 154, -30, 'weak', true);
    const shadow = scene.add.rectangle(0, ENEMY_BODY_Y + size / 2 - 4, size * 0.8, 16, C.deep);
    const name = onBack(label(scene, 0, 104, enemyName(e.k, e.strong), { ox: 0.5, size: SIZE.body, color: e.strong ? C.hot : C.ink }));
    this.tile.add([shadow, this.body, name, scene.add.rectangle(0, 148, 372, 40, C.deep), this.bar, this.hpText, this.after, this.guard, this.weak]);
    if (targeted && live) this.tile.add(corners(scene));
    this.setGuard(e.guard);
    this.setWeak(e.weak);
    if (!live) {
      this.tile.setAlpha(0.3);
      return;
    }
    const harm = (intent.t === 'attack' || intent.t === 'bite') && intent.v > 0;
    const next = scene.add.container(0, -186, [
      box(scene, 0, 0, 350, 84, harm ? C.danger : C.deep),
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

  /** 選んだ装備で減るなら、「48 ▶ 35」のように、今と後を並べる */
  private forecast(scene: Phaser.Scene, hp: number, left: number): Phaser.GameObjects.Container {
    const now = onBack(label(scene, -28, 0, `${hp}`, { ox: 1 }));
    const next = onBack(label(scene, 28, 0, left > 0 ? `${left}` : t('planKill'), { color: C.gold }));
    return scene.add.container(0, HP_Y, [now, arrow(scene, 0, 0), next]).setVisible(left !== hp);
  }

  setHp(hp: number): void {
    this.after.setVisible(false);
    this.hpText.setVisible(true);
    this.bar.drop(hp, this.max);
    this.hpText.setText(`${hp}/${this.max}`);
  }

  setGuard(n: number): void {
    this.guard.show(n);
  }

  setWeak(n: number): void {
    this.weak.show(n);
  }
}
