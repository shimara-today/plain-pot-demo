import Phaser from 'phaser';
import { ASSETS, BG_KEYS, SOUNDS } from '../../assets/manifest.ts';
import { audio } from '../audio.ts';
import { session } from '../session.ts';
import { FONT } from '../theme.ts';

export class Boot extends Phaser.Scene {
  constructor() {
    super('Boot');
  }

  preload(): void {
    this.load.setPath('assets/');
    for (const part of ['latin', 'japanese']) {
      this.load.font(`${FONT.display} ${part}`, `fonts/dela_gothic_one_${part}.woff2`, 'woff2');
      this.load.font(`${FONT.body} ${part}`, `fonts/zen_kaku_gothic_new_${part}.woff2`, 'woff2', { weight: '700' });
    }
    for (const a of ASSETS) this.load.image(a.key, a.path);
    for (const a of SOUNDS) if (!a.key.startsWith('bgm_')) this.load.audio(a.key, a.path);
  }

  create(): void {
    audio.start(this.game);
    // 20倍に広げるので、どの描き方でも粒の形を残す
    for (const k of BG_KEYS) this.textures.get(`bg_${k}`).setFilter(Phaser.Textures.FilterMode.NEAREST);
    this.scene.launch(session.settings.lang ? 'Title' : 'Language');
    // 曲は大きいので、最初の画面を出してから読む。届くまで audio は待つ
    for (const a of SOUNDS) if (a.key.startsWith('bgm_')) this.load.audio(a.key, a.path);
    this.load.once(Phaser.Loader.Events.COMPLETE, () => this.scene.stop());
    this.load.start();
  }
}
