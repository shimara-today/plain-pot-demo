import Phaser from 'phaser';
import { STAND_IN, type BgmKey, type SfxKey } from '../assets/manifest.ts';
import { VOLUME_MAX } from '../platform/save.ts';
import { session } from './session.ts';

/** 曲を小さくする、大きくするのにかける時間 */
const FADE = 400;
/** 同じ音を、続けて鳴らさない間 */
const SAME = 50;
/** 曲の代わりに聞かせる音。鳴り終わるまで、次の曲を始めない */
const JINGLE: Partial<Record<SfxKey, number>> = { sfx_win: 1700, sfx_lose: 1900, sfx_relic: 1800 };

/** 段から実際の音量へ。小さい方を細かくする */
const gain = (step: number): number => (step / VOLUME_MAX) ** 1.6;

/** 効果音と曲。鳴らす所は、すべてここを通す。曲は1つだけで、画面が変わっても続く */
class GameAudio {
  private game: Phaser.Game | null = null;
  private want: BgmKey | null = null;
  private now: { key: BgmKey; sound: Phaser.Sound.BaseSound; level: number } | null = null;
  /** 次の曲を始めるまでの残り */
  private rest = 0;
  private readonly last = new Map<SfxKey, number>();
  /** 自動検査が読む、鳴らした音 */
  private readonly played: string[] = [];

  start(game: Phaser.Game): void {
    this.game = game;
    // 場面の tween は描き直すたびに止まるので、曲の音量はゲーム全体の更新で変える
    game.events.on(Phaser.Core.Events.STEP, (_time: number, delta: number) => this.step(delta));
  }

  private has(key: string): boolean {
    return !!this.game?.cache.audio.exists(key);
  }

  play(key: SfxKey, volume = 1): void {
    const { game } = this;
    const real = this.has(key) ? key : STAND_IN[key];
    // 最初に画面を押すまでは鳴らせない。ためておくと、後で一度に鳴る
    if (!game || !real || !this.has(real) || game.sound.locked) return;
    const now = performance.now();
    if (now - (this.last.get(real) ?? -Infinity) < SAME) return;
    this.last.set(real, now);
    this.rest = Math.max(this.rest, JINGLE[real] ?? 0);
    this.played.push(real);
    game.canvas.dataset.sfx = this.played.slice(-30).join(' ');
    const v = gain(session.settings.sfx) * volume;
    if (v) game.sound.play(real, { volume: v });
  }

  /** 曲を替える。null なら止める。同じ曲なら続ける */
  music(key: BgmKey | null): void {
    this.want = key;
  }

  /** 曲を止めている場面か */
  get silent(): boolean {
    return !this.want;
  }

  private step(delta: number): void {
    const game = this.game!;
    this.rest = Math.max(0, this.rest - delta);
    const want = session.settings.bgm && this.want && this.has(this.want) ? this.want : null;
    const { now } = this;
    if (now) {
      const by = delta / FADE;
      now.level = Math.min(1, Math.max(0, now.level + (now.key === want ? by : -by)));
      if (now.level) (now.sound as Phaser.Sound.WebAudioSound).setVolume(now.level * gain(session.settings.bgm));
      else {
        now.sound.destroy();
        this.now = null;
        game.canvas.dataset.bgm = '';
      }
    } else if (want && !this.rest && !game.sound.locked) {
      const sound = game.sound.add(want, { loop: true, volume: 0 });
      sound.play();
      this.now = { key: want, sound, level: 0 };
      game.canvas.dataset.bgm = want;
    }
  }
}

export const audio = new GameAudio();
