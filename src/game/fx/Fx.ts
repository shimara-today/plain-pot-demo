import Phaser from 'phaser';
import type { SfxKey } from '../../assets/manifest.ts';
import { audio } from '../audio.ts';
import { session } from '../session.ts';
import { C, css, label, SIZE } from '../theme.ts';

/** 早送りの倍率 */
const FAST = 8;

/** 演出の共通の部品。待ち時間も動きも、早送りできる。速さは redraw() で元に戻る */
export class Fx {
  private fast = false;
  readonly scene: Phaser.Scene;

  constructor(scene: Phaser.Scene) {
    this.scene = scene;
  }

  skip(): void {
    this.fast = true;
    this.scene.tweens.timeScale = FAST;
  }

  /** 場面が終わったら、そのまま終わらない。続きが、消えた物に触らないようにする */
  wait(ms: number): Promise<void> {
    return new Promise((done) => {
      const { events } = this.scene;
      let left = ms;
      const step = (_time: number, delta: number) => {
        left -= this.fast ? delta * FAST : delta;
        if (left > 0) return;
        stop();
        done();
      };
      const stop = () => {
        events.off(Phaser.Scenes.Events.UPDATE, step);
        events.off(Phaser.Scenes.Events.SHUTDOWN, stop);
      };
      events.on(Phaser.Scenes.Events.UPDATE, step);
      events.once(Phaser.Scenes.Events.SHUTDOWN, stop);
    });
  }

  /** 早送りでは続けて鳴るので、小さくする */
  sound(key: SfxKey | null): void {
    audio.play(key, this.fast ? 0.5 : 1);
  }

  move(targets: object, to: Record<string, unknown>, duration: number, ease = 'Quad.easeOut'): Phaser.Tweens.Tween {
    return this.scene.tweens.add({ targets, duration, ease, ...to });
  }

  /** 素材が回りながら、釜の (x, y) へ飛び込んで消える */
  toss(o: Phaser.GameObjects.Container | Phaser.GameObjects.Image, x: number, y: number, delay: number, ms: number): void {
    this.move(o, { x, delay }, ms, 'Linear');
    this.move(o, { y, scale: o.scale * 0.3, angle: 200, delay, onComplete: () => o.destroy() }, ms, 'Back.easeIn');
  }

  /** 浮かんで消える文字 */
  pop(x: number, y: number, text: string, color: number, size: number = SIZE.top): void {
    const o = label(this.scene, x, y, text, { display: true, size, color, ox: 0.5 }).setDepth(10).setStroke(css(C.deep), 14);
    this.move(o, { scale: { from: 1.35, to: 1 } }, 130);
    this.move(o, { y: y - 90, alpha: { from: 1, to: 0 }, onComplete: () => o.destroy() }, 700, 'Quad.easeIn');
  }

  /** 物が小さく左右に揺れる */
  wobble(target: object, by = 18): void {
    this.move(target, { x: `+=${by}`, yoyo: true, repeat: 2 }, 50);
  }

  /** 画面全体の揺れ。設定で切れる。power は 0〜1 */
  quake(power: number, ms = 120): void {
    if (session.settings.shake) this.scene.cameras.main.shake(ms, 0.012 * Math.min(1, power));
  }

  /** 板の大きさの明るい面が、一瞬出て消える */
  flash(x: number, y: number, w: number, h: number, ms = 180): void {
    const o = this.scene.add.rectangle(x, y, w, h, C.ink).setDepth(9);
    this.move(o, { alpha: { from: 0.9, to: 0 }, onComplete: () => o.destroy() }, ms);
  }

  /** 絵の形のまま、一瞬だけ白く光る。色を変えられるのは WebGL の絵だけなので、ほかは四角で光らせる */
  shine(o: Phaser.GameObjects.Container | Phaser.GameObjects.Image, x: number, y: number, size: number): void {
    if (!(o instanceof Phaser.GameObjects.Image) || this.scene.renderer.type !== Phaser.WEBGL) return this.flash(x, y, size, size, 100);
    o.setTint(C.ink).setTintMode(Phaser.TintModes.FILL);
    this.scene.time.delayedCall(100, () => o.active && o.clearTint());
  }

  /** かけらが飛び散って落ちる。w と h は、元の物の大きさ */
  burst(x: number, y: number, colors: readonly number[], n: number, opt: { w?: number; h?: number; bit?: number; far?: number; fall?: number; ms?: number } = {}): void {
    const { w = 0, h = 0, bit = 26, far = 220, fall = 260, ms = 550 } = opt;
    for (let i = 0; i < n; i++) {
      const rnd = Phaser.Math.FloatBetween;
      const s = bit * rnd(0.5, 1.2);
      const o = this.scene.add.polygon(x + rnd(-w, w) / 2, y + rnd(-h, h) / 2, [0, s * 0.3, s * 0.6, 0, s, s * 0.7, s * 0.3, s], colors[i % colors.length]).setDepth(9);
      const a = (Math.PI * 2 * i) / n;
      this.move(o, { x: o.x + Math.cos(a) * far * rnd(0.5, 1), angle: rnd(-270, 270), onComplete: () => o.destroy() }, ms, 'Quad.easeOut');
      // 少し上がってから落ちる
      this.move(o, { y: o.y + fall * rnd(0.6, 1) }, ms, 'Back.easeIn');
      this.move(o, { alpha: 0, delay: ms * 0.7 }, ms * 0.3, 'Linear');
    }
  }

  /** 湯気が上がって消える。bit は粒の大きさで、釜の絵の1ドットに合わせる */
  steam(x: number, y: number, w: number, n: number, bit: number, color: number = C.mut): void {
    for (let i = 0; i < n; i++) {
      const o = this.scene.add.rectangle(x + ((i + 0.5) / n - 0.5) * w, y, bit, bit, color, 0.8).setDepth(8);
      this.move(o, { y: y - 130 - (i % 4) * 35, scale: { from: 0.6, to: 1.4 }, alpha: 0, delay: (i % 5) * 50, onComplete: () => o.destroy() }, 480);
    }
  }
}
