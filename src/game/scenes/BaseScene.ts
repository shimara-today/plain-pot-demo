import Phaser from 'phaser';
import { t } from '../../i18n/index.ts';
import type { RelicId } from '../../core/data/relics.ts';
import { C, H, PAD, W, label } from '../theme.ts';
import { art } from '../ui/art.ts';
import { Tile, type TileOpts } from '../ui/Tile.ts';
import { button, panel } from '../ui/widgets.ts';

/**
 * 状態から画面全体を描き直す方式の土台。
 * 矢印キーで近くの押せる物へ移り、Enter か Space で押す。
 */
export abstract class BaseScene extends Phaser.Scene {
  private focusId: string | null = null;
  /** 画面の上に重ねる説明。どこかを押すと閉じる */
  private overlay: (() => void) | null = null;
  /** 2回押しのボタンで、1回押された物 */
  private armed: string | null = null;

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
    this.overlay = null;
    this.armed = null;
    this.input.keyboard?.on(Phaser.Input.Keyboard.Events.ANY_KEY_DOWN, (e: KeyboardEvent) => {
      if (e.repeat || e.ctrlKey || e.metaKey || e.altKey) return;
      if (this.overlay) {
        this.closeOverlay();
        e.preventDefault();
      } else if (this.onKey(e.key) || this.navigate(e.key)) e.preventDefault();
    });
    this.redraw();
  }

  redraw(): void {
    // 演出中の物が残らないよう、動きも止めてから作り直す
    this.tweens.killAll();
    // children.removeAll() は並びから外すだけで、見えない物が押せるまま残る
    for (const c of [...this.children.list]) c.destroy();
    this.cameras.main.setBackgroundColor(C.bg);
    this.draw();
    if (this.overlay) {
      this.add
        .rectangle(W / 2, H / 2, W, H, C.deep, 0.85)
        .setInteractive()
        .on(Phaser.Input.Events.GAMEOBJECT_POINTER_UP, () => this.closeOverlay());
      this.overlay();
    } else this.showFocus();
    // 作ったばかりの物は、次のフレームから押せる
    this.setMark('busy');
    this.events.off(Phaser.Scenes.Events.UPDATE, this.ready, this);
    this.events.once(Phaser.Scenes.Events.UPDATE, this.ready, this);
  }

  private ready(): void {
    this.setMark(`${this.scene.key}:${this.mark()}${this.overlay ? '?' : ''}`);
  }

  protected backButton(text = t('back')): void {
    button(this, { id: 'back', x: W - PAD - 130, y: 84, w: 260, h: 130, text, onTap: () => this.back() });
  }

  protected openOverlay(draw: () => void): void {
    this.overlay = draw;
    this.redraw();
  }

  private closeOverlay(): void {
    this.overlay = null;
    this.redraw();
  }

  /** 遊び方を重ねて出す。keywords なら言葉の説明も付ける */
  protected openHelp(lines: readonly string[], keywords = false): void {
    const rows: [string, number][] = lines.map((s) => [s, C.ink]);
    if (keywords) for (const k of ['block', 'weak', 'thorns'] as const) rows.push([t('keywordLine', { name: t(k), about: t(`${k}.about`) }), C.block]);
    this.openOverlay(() => {
      const h = 260 + rows.length * 84;
      const top = (H - h) / 2;
      panel(this, 160, top, W - 320, h);
      label(this, W / 2, top + 76, t('howto'), { display: true, size: 56, ox: 0.5 });
      rows.forEach(([s, color], i) => label(this, 230, top + 180 + i * 84, s, { size: 44, color }));
      label(this, W / 2, top + h - 48, t('closeHint'), { ox: 0.5, color: C.mut });
    });
  }

  protected helpButton(x: number, y: number, onTap: () => void): void {
    button(this, { id: 'help', x, y, w: 130, h: 130, text: t('help'), size: 56, onTap });
  }

  /** この煮で効いているレリックの絵。押すと効果を出す。x は左端 */
  protected relicStrip(x: number, y: number, relics: readonly RelicId[]): void {
    if (!relics.length) return;
    const w = relics.length * 72 + 24;
    const strip = new Tile(this, { id: 'using', x: x + w / 2, y, w, h: 100, color: C.panel, onTap: () => this.openRelics(relics) });
    relics.forEach((id, i) => strip.add(art(this, (i - (relics.length - 1) / 2) * 72, 0, `relic_${id}`, 60)));
  }

  private openRelics(relics: readonly RelicId[]): void {
    this.openOverlay(() => {
      panel(this, 260, 190, W - 520, 700);
      label(this, W / 2, 266, t('relicsUsing'), { display: true, size: 50, ox: 0.5 });
      relics.forEach((id, i) => {
        const [name, text] = [t(`relic.${id}`), t(`relic.${id}.about`)];
        const y = 400 + i * 160;
        art(this, 370, y, `relic_${id}`, 120);
        label(this, 460, y - 34, name, { size: 50 });
        label(this, 460, y + 34, text, { size: 44, color: C.mut });
      });
      label(this, W / 2, 846, t('closeHint'), { ox: 0.5, color: C.mut });
    });
  }

  /** 2回押すと実行するボタン */
  protected confirmButton(o: TileOpts & { id: string; text: string; sure: string; size?: number; onTap: () => void }): void {
    const armed = this.armed === o.id;
    button(this, {
      ...o,
      text: armed ? o.sure : o.text,
      color: armed ? C.danger : o.color,
      onTap: () => {
        this.armed = armed ? null : o.id;
        if (armed) o.onTap();
        else this.redraw();
      },
    });
  }

  /** 2回押しを、1回目の前に戻す */
  protected disarm(): void {
    this.armed = null;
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
        return { x, along, cost: Math.abs(along) + across * 2 };
      })
      .filter((c) => !now || c.along > 10)
      .sort((a, b) => a.cost - b.cost)[0];
    if (best) this.focusId = best.x.id;
    this.showFocus();
    return true;
  }
}
