import Phaser from 'phaser';
import { t, tr } from '../../i18n/index.ts';
import { KEEP_JAR_FROM, REFORGE, recipeOf, type BaseGearId, type GearId } from '../../core/data/gear.ts';
import { mixPlus, traitPlus } from '../../core/camp.ts';
import { countOf, type RelicId } from '../../core/data/relics.ts';
import type { Tune } from '../../core/data/tune.ts';
import type { StyleId } from '../../core/data/styles.ts';
import { gearNumbers } from '../../core/style.ts';
import { MAT_IDS, MAT_PAIRS, TRAIT_IDS, type MatId } from '../../core/types.ts';
import { session } from '../session.ts';
import { C, H, PAD, W, css, label, SIZE } from '../theme.ts';
import { art } from '../ui/art.ts';
import { Tile, type TileOpts } from '../ui/Tile.ts';
import { rich } from '../ui/rich.ts';
import { button, matArt, panel, relicAbout, relicsText, shortWords } from '../ui/widgets.ts';

/**
 * 状態から画面全体を描き直す方式の土台。
 * 矢印キーで近くの押せる物へ移り、Enter か Space で押す。
 */
export abstract class BaseScene extends Phaser.Scene {
  protected focusId: string | null = null;
  /** 画面の上に重ねる説明。どこかを押すと閉じる */
  private overlay: (() => void) | null = null;
  /** 重ねた画面の中で選ぶ物がある。キー操作は、重ねた物だけに効く */
  private modal = false;
  /** 重ねた画面より下にある物の数 */
  private under = 0;
  /** 2回押しのボタンで、1回押された物 */
  private armed: string | null = null;

  /** 今の状態を描く。redraw() から呼ばれる */
  protected abstract draw(): void;
  /** 画面ごとのキー操作。使ったら true */
  protected onKey(_key: string): boolean {
    return false;
  }
  /** どこも選んでいない時の Enter */
  protected onEnter(): void {}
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
      if (this.overlay && !(this.modal && e.key !== 'Escape')) {
        this.closeOverlay();
        e.preventDefault();
      } else if ((!this.overlay && this.onKey(e.key)) || this.navigate(e.key)) e.preventDefault();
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
    this.under = this.children.length;
    if (this.overlay) {
      this.add
        .rectangle(W / 2, H / 2, W, H, C.deep, 0.85)
        .setInteractive()
        .on(Phaser.Input.Events.GAMEOBJECT_POINTER_UP, () => this.closeOverlay());
      this.overlay();
    }
    this.showFocus();
    // 作ったばかりの物は、次のフレームから押せる
    this.setMark('busy');
    this.events.off(Phaser.Scenes.Events.UPDATE, this.ready, this);
    this.events.once(Phaser.Scenes.Events.UPDATE, this.ready, this);
  }

  private ready(): void {
    // 自動検査が、押せる物の場所を知るのに使う
    this.game.canvas.dataset.tiles = JSON.stringify(Object.fromEntries(this.tiles().map((x) => [x.id, [x.x, x.y, x.height]])));
    this.setMark(`${this.scene.key}:${this.mark()}${this.overlay ? '?' : ''}`);
  }

  protected backButton(text = t('back')): void {
    button(this, { id: 'back', x: W - PAD - 130, y: 84, w: 260, h: 130, text, onTap: () => this.back() });
  }

  /** modal なら、中の物をキーでも選べる。閉じるのは、外を押すか Escape */
  protected openOverlay(draw: () => void, modal = false): void {
    this.overlay = draw;
    this.modal = modal;
    this.redraw();
  }

  protected closeOverlay(): void {
    this.overlay = null;
    this.redraw();
  }

  /** 遊び方を重ねて出す。keywords なら言葉の説明も付ける。chart があれば、合成の図へのボタンを置く */
  protected openHelp(lines: readonly string[], keywords = false, chart?: { tune: Tune; style: StyleId | null }): void {
    const rows: [string, number][] = lines.map((s) => [s, C.ink]);
    if (keywords) for (const k of ['block', 'weak', 'thorns'] as const) rows.push([t('keywordLine', { name: t(k), about: t(`${k}.about`) }), C.info]);
    this.openOverlay(() => {
      // 図へのボタンは、見出しの右に置く
      const h = 260 + rows.length * 84;
      const top = (H - h) / 2;
      panel(this, 160, top, W - 320, h);
      label(this, W / 2, top + 76, t('howto'), { display: true, size: SIZE.lead, ox: 0.5 });
      rows.forEach(([s, color], i) => rich(this, 230, top + 180 + i * 84, s, { color }));
      label(this, W / 2, top + h - 48, t('closeHint'), { ox: 0.5, color: C.mut });
      if (chart) button(this, { id: 'chart', x: W - 380, y: top + 76, w: 340, h: 130, text: t('chartButton'), onTap: () => this.openChart(chart.tune, chart.style) });
    });
  }

  /** 作成と合成でできる装備の図。無限煮会の強化鍛錬と変わり種も下に並べる */
  protected openChart(tune: Tune, style: StyleId | null): void {
    const mat = (x: number, y: number, k: MatId) => matArt(this, x, y, k, 56);
    const gear = (x: number, y: number, k: GearId, detail = true) => {
      art(this, x + 40, y, `gear_${k}`, 72);
      const name = label(this, x + 90, y, t(`gear.${k}`));
      if (!detail) return;
      rich(this, name.x + name.width + 28, y, shortWords(gearNumbers(tune, style, k)).join(' '), { color: C.mut });
    };
    this.openOverlay(() => {
      panel(this, 30, 16, W - 60, H - 32);
      label(this, W / 2, 64, t('chartButton'), { display: true, size: SIZE.body, ox: 0.5 });

      label(this, 90, 128, t('chart.craft'), { color: C.ok });
      MAT_PAIRS.forEach(([a, b], i) => {
        const x = 90 + i * 610;
        mat(x + 30, 200, a);
        mat(x + 96, 200, b);
        gear(x + 140, 200, recipeOf(a, b)!);
      });

      label(this, 90, 280, t('chart.reforge'), { color: C.change });
      (Object.entries(REFORGE) as [BaseGearId, NonNullable<(typeof REFORGE)[GearId]>][]).forEach(([from, base], i) => {
        const to: Partial<Record<MatId, GearId>> = from === KEEP_JAR_FROM.gear ? { ...base, [KEEP_JAR_FROM.mat]: 'keepJar' } : base;
        const x = 90 + (i % 2) * 910;
        const y = 356 + Math.floor(i / 2) * 176;
        const mats = MAT_IDS.filter((m) => to[m]);
        // 元の装備は、できる物の縦の中央に置く
        gear(x, y + 42, from, false);
        mats.forEach((m, n) => {
          const row = y + (mats.length > 1 ? n * 84 : 42);
          mat(x + 320, row, m);
          gear(x + 370, row, to[m]!);
        });
      });

      rich(this, 90, 884, tr('chart.extra'), { color: C.gold });
      MAT_PAIRS.forEach(([a, b], i) => {
        const x = 90 + i * 610;
        const [key, n] = mixPlus(tune, a, b)!;
        mat(x + 30, 944, a);
        mat(x + 96, 944, b);
        rich(this, x + 144, 944, tr(`plus.${key}`, { n }));
      });
      TRAIT_IDS.forEach((k, i) => {
        const [key, n] = traitPlus(tune, k);
        const x = 90 + i * 352;
        art(this, x + 28, 1012, `trait_${k}`, 52);
        rich(this, x + 64, 1012, `${t(`trait.${k}`)} ${tr(`plus.${key}`, { n })}`);
      });
    });
  }

  /** 煮物か図鑑を見るボタン。図鑑が空なら押せない。戻ると、今の画面になる */
  protected relicsButton(at: { x: number; y: number; w: number; h: number }): void {
    const seen = session.progress.codex.length;
    const text = session.owned.length ? relicsText(session.course.equipped.length, session.stew) : t('codexButton', { n: seen });
    button(this, { ...at, id: 'relics', text, onTap: session.hasRelics ? () => this.scene.start('Relics', { from: this.scene.key }) : null });
  }

  protected helpButton(x: number, y: number, onTap: () => void): void {
    button(this, { id: 'help', x, y, w: 130, h: 130, text: t('help'), size: SIZE.lead, onTap });
  }

  /** この煮会で効いている煮物の絵。押すと効果を出す。x は左端。onTap があれば、そちらを行う */
  protected relicStrip(x: number, y: number, relics: readonly RelicId[], extra = false, onTap?: () => void): void {
    const ids = [...new Set(relics)];
    if (!ids.length && !onTap) return;
    // 4つからは小さくして、2段に並べる
    const small = ids.length > 3;
    const cols = small ? Math.ceil(ids.length / 2) : Math.max(1, ids.length);
    const step = small ? 60 : 72;
    const w = cols * step + 24;
    const strip = new Tile(this, { id: 'using', x: x + w / 2, y, w, h: 130, color: C.panel, onTap: onTap ?? (() => this.openRelics(relics, extra)) });
    ids.forEach((id, i) => {
      const at = ((i % cols) - (cols - 1) / 2) * step;
      const row = small ? (i < cols ? -28 : 28) : 0;
      const n = countOf(relics, id);
      // 重ねた数がある物は、絵を左上に寄せて、数と重ならないようにする
      const shift = n > 1 ? (small ? 6 : 8) : 0;
      strip.add(art(this, at - shift, row - shift, `relic_${id}`, (small ? 48 : 60) - shift));
      if (n > 1) strip.add(label(this, at + step / 2 + 4, row + (small ? 12 : 24), small ? `${n}` : t('times', { n }), { ox: 1, color: C.ok }).setStroke(css(C.deep), 10));
    });
  }

  private openRelics(relics: readonly RelicId[], extra: boolean): void {
    const ids = [...new Set(relics)];
    const many = ids.length > 4;
    this.openOverlay(() => {
      panel(this, many ? 60 : 260, 100, W - (many ? 120 : 520), 880);
      label(this, W / 2, 170, t('relicsUsing'), { display: true, size: SIZE.body, ox: 0.5 });
      ids.forEach((id, i) => {
        const n = countOf(relics, id);
        const name = n > 1 ? t('join.items', { a: t(`relic.${id}`), b: t('times', { n }) }) : t(`relic.${id}`);
        const x = many ? 110 + (i % 2) * 870 : 310;
        const y = 290 + (many ? Math.floor(i / 2) * 132 : i * 150);
        art(this, x + 55, y, `relic_${id}`, 100);
        label(this, x + 126, y - 30, name, { size: SIZE.body });
        rich(this, x + 126, y + 30, relicAbout(id, n, extra), { color: C.mut, tips: false });
      });
      label(this, W / 2, 940, t('closeHint'), { ox: 0.5, color: C.mut });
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
    // 重ねた画面が出ている間は、下の物を選べない
    return this.children.getChildren().slice(this.overlay ? this.under : 0).filter((c): c is Tile => c instanceof Tile && !!c.onTap);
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
      if (now) now.onTap!();
      else this.onEnter();
      return true;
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
