import Phaser from 'phaser';
import { ASSETS, BG_KEYS, SOUNDS } from '../../assets/manifest.ts';
import { audio } from '../audio.ts';
import { session } from '../session.ts';
import { useLang } from '../lang.ts';
import { FONT, NAMES } from '../theme.ts';

export class Boot extends Phaser.Scene {
  constructor() {
    super('Boot');
  }

  /** 前に選んだ言語。ほかの素材と並べて読む */
  private lang: Promise<void> | null = null;

  preload(): void {
    const { lang } = session.settings;
    // まだ選んでいなければ、index.html の2つの言語の文のまま
    this.lang = lang && useLang(lang);
    this.load.setPath('assets/');
    // どの言語でも使う字だけ。言語ごとの字は lang.ts が読む
    this.load.font(`${FONT.display} latin`, 'fonts/dela_gothic_one_latin.woff2', 'woff2');
    this.load.font(`${FONT.body} latin`, 'fonts/zen_kaku_gothic_new_latin.woff2', 'woff2', { weight: '700' });
    for (const name of NAMES) this.load.font(name, `fonts/${name}.woff2`, 'woff2');
    for (const a of ASSETS) this.load.image(a.key, a.path);
    for (const a of SOUNDS) if (!a.key.startsWith('bgm_')) this.load.audio(a.key, a.path);
  }

  async create(): Promise<void> {
    await this.lang;
    audio.start(this.game);
    // 20倍に広げるので、どの描き方でも粒の形を残す
    for (const k of BG_KEYS) this.textures.get(`bg_${k}`).setFilter(Phaser.Textures.FilterMode.NEAREST);
    this.scene.launch(this.lang ? 'Title' : 'Language');
    // 曲は大きいので、最初の画面を出してから読む。届くまで audio は待つ
    for (const a of SOUNDS) if (a.key.startsWith('bgm_')) this.load.audio(a.key, a.path);
    this.load.once(Phaser.Loader.Events.COMPLETE, () => this.scene.stop());
    this.load.start();
  }
}
