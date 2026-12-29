import Phaser from 'phaser';
import { t } from '../../i18n/index.ts';
import { C, H, PAD, W } from '../theme.ts';
import { Tile } from '../ui/Tile.ts';
import { button } from '../ui/widgets.ts';

/**
 * 状態から画面全体を描き直す方式の土台。
 * 矢印キーで近くの押せる物へ移り、Enter か Space で押す。
 */
export abstract class BaseScene extends Phaser.Scene {
  private focusId: string | null = null;

  /** 今の状態を描く。redraw() から呼ばれる */
  protected abstract draw(): void;
  /** 画面ごとのキー操作。使ったら true */
  protected onKey(_key: string): boolean {
    return false;
  }
  /** 画面の中の細かい状態。自動検査が、次に押せるようになるのを待つのに使う */
  protected mark(): string {
    return '';
  }
  private setMark(value: string): void {
    this.game.canvas.dataset.screen = value;
  }
  protected back(): void {
    this.scene.start('Title');
  }

  create(): void {
    this.focusId = null;
    this.input.keyboard?.on(Phaser.Input.Keyboard.Events.ANY_KEY_DOWN, (e: KeyboardEvent) => {
      if (e.repeat || e.ctrlKey || e.metaKey || e.altKey) return;
      if (this.onKey(e.key) || this.navigate(e.key)) e.preventDefault();
    });
    this.redraw();
  }

  redraw(): void {
    // 演出中の物が残らないよう、動きも止めてから作り直す
    this.tweens.killAll();
    this.children.removeAll(true);
    this.cameras.main.setBackgroundColor(C.bg);
    this.draw();
    this.showFocus();
    // 作ったばかりの物は、次のフレームから押せる
    this.setMark('busy');
    this.events.off(Phaser.Scenes.Events.UPDATE, this.ready, this);
    this.events.once(Phaser.Scenes.Events.UPDATE, this.ready, this);
  }

  private ready(): void {
    this.setMark(`${this.scene.key}:${this.mark()}`);
  }

  protected backButton(text = t.back): void {
    button(this, { id: 'back', x: W - PAD - 130, y: 84, w: 260, h: 130, text, onTap: () => this.back() });
  }

  private tiles(): Tile[] {
    return this.children.getChildren().filter((c): c is Tile => c instanceof Tile && !!c.onTap);
  }

  private showFocus(): void {
    for (const tile of this.tiles()) tile.setFocus(tile.id === this.focusId);
  }

  private navigate(key: string): boolean {
    if (key === 'Escape') {
      this.back();
      return true;
    }
    const tiles = this.tiles();
    const now = tiles.find((x) => x.id === this.focusId);
    if (key === 'Enter' || key === ' ') {
      now?.onTap!();
      return !!now;
    }
    const dir = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] }[key];
    if (!dir || !tiles.length) return false;
    const from = now ?? { x: W / 2, y: H / 2 };
    const [dx, dy] = dir as [number, number];
    const best = tiles
      .filter((x) => x !== now)
      .map((x) => {
        const along = (x.x - from.x) * dx + (x.y - from.y) * dy;
        const across = Math.abs((x.x - from.x) * dy) + Math.abs((x.y - from.y) * dx);
        return { x, along, cost: along + across * 2 };
      })
      .filter((c) => !now || c.along > 10)
      .sort((a, b) => a.cost - b.cost)[0];
    if (best) this.focusId = best.x.id;
    this.showFocus();
    return true;
  }
}
