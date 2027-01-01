import Phaser from 'phaser';
import { t, tr } from '../../i18n/index.ts';
import { KEEP_JAR_FROM, REFORGE, recipeOf, type BaseGearId, type GearId } from '../../core/data/gear.ts';
import { mixPlus, traitPlus } from '../../core/camp.ts';
import { countOf } from '../../core/data/relics.ts';
import type { Tune } from '../../core/data/tune.ts';
import type { StyleId } from '../../core/data/styles.ts';
import { gearNumbers, statsOf } from '../../core/style.ts';
import { revivesLeft } from '../../core/battle.ts';
import { isExtra, STEWS } from '../../core/data/extra.ts';
import { usedSlots } from '../../core/progress.ts';
import { MAT_IDS, MAT_PAIRS, TRAIT_IDS, type Gear, type MatId, type Run } from '../../core/types.ts';
import type { BgmKey } from '../../assets/manifest.ts';
import { audio } from '../audio.ts';
import { Fx } from '../fx/Fx.ts';
import { session } from '../session.ts';
import { C, H, PAD, W, label, SIZE } from '../theme.ts';
import { art } from '../ui/art.ts';
import { BackdropView, type Backdrop } from '../ui/backdrop.ts';
import { spills } from '../ui/spill.ts';
import { tuck } from '../ui/tuck.ts';
import { Tile, type TileOpts } from '../ui/Tile.ts';
import { lineCount, rich } from '../ui/rich.ts';
import { logBlocks, logPages, type LogRow } from '../ui/logText.ts';
import { arrow, button, gearAbout, HpBar, matArt, matRow, panel, relicAbout, relicsText, shortWords, styleBadge } from '../ui/widgets.ts';

type Row = readonly [text: string, color: number];
const WRAP = W - 430;
/** 縦に並べる文の、字の大きさと、それぞれの上からの位置。1行に入らない文は折り返し、high に入らなければ字を小さくする。step は、全部が1行の時の間隔 */
function flow(rows: readonly Row[], step: number, high: number): { size: number; tops: number[]; h: number } {
  const lines = (size: number) => rows.map(([s]) => lineCount(s, { size, wrap: WRAP }));
  if (lines(SIZE.note).every((n) => n === 1)) return { size: SIZE.note, tops: rows.map((_, i) => i * step - 24), h: rows.length * step };
  const heights = (size: number) => lines(size).map((n) => n * size * 1.2 + 16);
  const sum = (list: number[]) => list.reduce((a, b) => a + b, 0);
  let size: number = SIZE.note;
  while (sum(heights(size)) > high && size > 28) size -= 2;
  const all = heights(size);
  return { size, tops: all.map((_, i) => sum(all.slice(0, i)) - 24), h: sum(all) };
}
function paragraphs(scene: Phaser.Scene, x: number, y: number, rows: readonly Row[], { size, tops }: ReturnType<typeof flow>): void {
  rows.forEach(([s, color], i) => rich(scene, x, y + tops[i]!, s, { size, color, wrap: WRAP, oy: 0 }));
}

/** コース全体の遊び方 */
const courseHelp = (): string[] => [tr('help.title0'), tr('help.title1'), tr('help.title2'), tr('help.title3', { fights: session.tune.fights, stews: STEWS }), tr('help.title4'), tr('help.title5', { n: STEWS })];

/**
 * 状態から画面全体を描き直す方式の土台。
 * 矢印キーで近くの押せる物へ移り、Enter か Space で押す。
 */
export abstract class BaseScene extends Phaser.Scene {
  protected focusId: string | null = null;
  /** 画面の上に重ねる説明。どこかを押すと閉じる */
  private overlay: (() => void) | null = null;
  /** 重ねた画面の中で選ぶ物がある。キー操作は、重ねた物だけが受ける */
  private modal = false;
  /** 重ねた画面より下にある物の数 */
  private under = 0;
  /** 2回押しのボタンで、1回押された物 */
  private armed: string | null = null;
  private scenery: BackdropView | null = null;
  /** 操作を止めて見せている演出 */
  private fx: Fx | null = null;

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
  /** この画面の曲。null なら止め、undefined なら前の画面の曲を続ける */
  protected music(): BgmKey | null | undefined {
    return 'bgm_hunt';
  }
  /** この画面の背景。null なら敷かない */
  protected readonly backdrop: Backdrop | null = null;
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
    this.fx = null;
    this.scenery = this.backdrop && new BackdropView(this.backdrop);
    // 通しプレイが、画面を撮る時に呼ぶ
    Object.assign(this.game.canvas, { spills: () => spills(this.children.list.slice(this.overlay ? this.under : 0)) });
    const music = this.music();
    if (music !== undefined) audio.music(music);
    this.input.keyboard?.on(Phaser.Input.Keyboard.Events.ANY_KEY_DOWN, (e: KeyboardEvent) => {
      if (e.repeat || e.ctrlKey || e.metaKey || e.altKey) return;
      if (this.fx) {
        this.fx.skip();
        e.preventDefault();
      } else if (this.overlay && !(this.modal && e.key !== 'Escape')) {
        this.closeOverlay();
        e.preventDefault();
      } else if ((!this.overlay && this.onKey(e.key)) || this.navigate(e.key)) e.preventDefault();
    });
    this.redraw();
  }

  redraw(): void {
    // 演出中の物が残らないよう、動きも止めてから作り直す
    this.tweens.killAll();
    this.tweens.timeScale = 1;
    // children.removeAll() は並びから外すだけで、見えない物が押せるまま残る
    for (const c of [...this.children.list]) c.destroy();
    this.cameras.main.setBackgroundColor(C.bg);
    this.draw();
    tuck(this.children.list);
    this.scenery?.lay(this);
    this.under = this.children.length;
    if (this.overlay) {
      this.add
        .rectangle(W / 2, H / 2, W, H, C.deep, 0.85)
        .setInteractive()
        .on(Phaser.Input.Events.GAMEOBJECT_POINTER_UP, () => this.closeOverlay());
      this.overlay();
      tuck(this.children.list.slice(this.under));
    }
    this.showFocus();
    // 作ったばかりの物は、次のフレームから押せる
    this.setMark('busy');
    this.events.off(Phaser.Scenes.Events.UPDATE, this.ready, this);
    this.events.once(Phaser.Scenes.Events.UPDATE, this.ready, this);
  }

  /** 今の画面の上で演出を見せる。その間は操作を止め、押すかキーで早送りする。途中で画面が変わったら、終わらない */
  protected async animate(play: (fx: Fx) => Promise<void>): Promise<void> {
    const fx = new Fx(this);
    this.fx = fx;
    this.events.off(Phaser.Scenes.Events.UPDATE, this.ready, this);
    this.setMark('busy');
    // 下の物を押せないように、全体を覆う
    this.add.zone(W / 2, H / 2, W, H).setDepth(100).setInteractive().on(Phaser.Input.Events.GAMEOBJECT_POINTER_DOWN, () => fx.skip());
    await play(fx);
    this.fx = null;
  }

  private ready(): void {
    // 自動検査が、押せる物の場所を知るのに使う
    this.game.canvas.dataset.tiles = JSON.stringify(Object.fromEntries(this.tiles().map((x) => [x.id, [x.x, x.y, x.height, x.width]])));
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
      const text = flow(rows, rows.length > 9 ? 74 : 84, H - 280);
      const h = 260 + text.h;
      const top = (H - h) / 2;
      panel(this, 160, top, W - 320, h);
      label(this, W / 2, top + 76, t('howto'), { display: true, size: SIZE.lead, ox: 0.5 });
      paragraphs(this, 230, top + 180, rows, text);
      label(this, W / 2, top + h - 48, t('closeHint'), { ox: 0.5, color: C.mut });
      if (chart) button(this, { id: 'chart', x: W - 380, y: top + 76, w: 340, h: 130, text: t('chartButton'), onTap: () => this.openChart(chart.tune, chart.style) });
    });
  }

  /** 作成、合成、強化と変わり種の図。上のボタンでページを替える */
  protected openChart(tune: Tune, style: StyleId | null): void {
    const pages = ['craft', 'reforge', 'extraPage'] as const;
    let page: (typeof pages)[number] = 'craft';
    const mat = (x: number, y: number, k: MatId, size = 84) => matArt(this, x, y, k, size);
    const gear = (x: number, y: number, k: GearId) => {
      art(this, x, y, `gear_${k}`, 100);
      label(this, x + 70, y - 28, t(`gear.${k}`), { size: SIZE.body });
      rich(this, x + 70, y + 30, shortWords(gearNumbers(tune, style, k)).join(' '), { color: C.mut });
    };
    const draw = {
      craft: () =>
        MAT_PAIRS.forEach(([a, b], i) => {
          const y = 390 + i * 210;
          mat(520, y, a, 120);
          label(this, 620, y, t('plus'), { size: SIZE.lead, ox: 0.5 });
          mat(720, y, b, 120);
          arrow(this, 870, y);
          gear(1020, y, recipeOf(a, b)!);
        }),
      // 元の装備から、入れる素材ごとに枝を分ける
      reforge: () =>
        (Object.entries(REFORGE) as [BaseGearId, NonNullable<(typeof REFORGE)[GearId]>][]).forEach(([from, base], i) => {
          const to: Partial<Record<MatId, GearId>> = from === KEEP_JAR_FROM.gear ? { ...base, [KEEP_JAR_FROM.mat]: 'keepJar' } : base;
          const x = 100 + (i % 2) * 900;
          const y = 400 + Math.floor(i / 2) * 235;
          const mats = MAT_IDS.filter((m) => to[m]);
          const line = this.add.graphics().lineStyle(6, C.line);
          art(this, x + 70, y - 24, `gear_${from}`, 110);
          label(this, x + 70, y + 62, t(`gear.${from}`), { ox: 0.5 });
          mats.forEach((m, n) => {
            const row = y + (n - (mats.length - 1) / 2) * 112;
            line.lineBetween(x + 145, y, x + 200, y).lineBetween(x + 200, y, x + 200, row).lineBetween(x + 200, row, x + 400, row);
            mat(x + 290, row, m);
            art(this, x + 445, row, `gear_${to[m]!}`, 90);
            label(this, x + 505, row - 26, t(`gear.${to[m]!}`), { size: SIZE.body });
            rich(this, x + 505, row + 28, shortWords(gearNumbers(tune, style, to[m]!)).join(' '), { color: C.mut });
          });
        }),
      extraPage: () => {
        rich(this, 130, 330, tr('help.extra.mix'), { color: C.mut });
        MAT_PAIRS.forEach(([a, b], i) => {
          const x = 180 + i * 580;
          const [key, n] = mixPlus(tune, a, b)!;
          mat(x, 430, a);
          mat(x + 96, 430, b);
          rich(this, x + 170, 430, tr(`plus.${key}`, { n }), { size: SIZE.body });
        });
        rich(this, 130, 580, tr('help.extra.fine'), { color: C.mut });
        TRAIT_IDS.forEach((k, i) => {
          const [key, n] = traitPlus(tune, k);
          const x = 180 + (i % 3) * 580;
          const y = 680 + Math.floor(i / 3) * 120;
          art(this, x, y, `trait_${k}`, 96);
          rich(this, x + 70, y, `${t(`trait.${k}`)}　${tr(`plus.${key}`, { n })}`, { size: SIZE.body });
        });
      },
    };
    this.openOverlay(() => {
      panel(this, 30, 16, W - 60, H - 32);
      pages.forEach((p, i) => {
        const text = p === 'extraPage' ? t('chart.extraPage') : t(p);
        button(this, { id: `chart_${p}`, x: W / 2 + (i - 1) * 540, y: 110, w: 510, h: 130, text, primary: p === page, onTap: () => {
          page = p;
          this.redraw();
        } });
      });
      if (page !== 'extraPage') label(this, W / 2, 232, t(`chart.${page}`), { ox: 0.5, color: C.mut });
      draw[page]();
      label(this, W / 2, H - 50, t('closeHint'), { ox: 0.5, color: C.mut });
    }, true);
  }

  /** 煮物か図鑑を見るボタン。図鑑が空なら押せない。戻ると、今の画面になる */
  protected relicsButton(at: { x: number; y: number; w: number; h: number }): void {
    const seen = session.progress.codex.length;
    const text = session.owned.length ? relicsText(usedSlots(session.course), session.stew) : t('codexButton', { n: seen });
    button(this, { ...at, id: 'relics', text, onTap: session.hasRelics ? () => this.scene.start('Relics', { from: this.scene.key }) : null });
  }

  /** 右上の「？」と歯車。log なら、その左にログ。help がなければ、タイトルと同じ遊び方を出す */
  protected corner(help: () => void = () => this.openHowto(), log = false): void {
    if (log) button(this, { id: 'log', x: W - PAD - 365, y: 84, w: 130, h: 130, text: t('log'), onTap: () => this.openLog() });
    button(this, { id: 'help', x: W - PAD - 215, y: 84, w: 130, h: 130, text: t('help'), size: SIZE.lead, onTap: help });
    const gear = new Tile(this, { id: 'settings', x: W - PAD - 65, y: 84, w: 130, h: 130, onTap: () => this.openSettings() });
    gear.add(art(this, 0, 0, 'icon_gear', 82));
  }

  protected openHowto(): void {
    this.openHelp(courseHelp(), true);
  }

  /** 設定へ。戻ると from の画面になる */
  protected openSettings(from: string = this.scene.key): void {
    this.scene.start('Settings', { from });
  }

  /** 上の帯：場所、体力、煮物、素材の順。どの画面でも同じ位置に置く。戦闘は体力を下に出すので hp を省く */
  protected topBar(run: Run, o: { place: string; hp?: boolean; onRelics?: () => void; mats?: boolean; right?: number }): void {
    label(this, PAD, 84, o.place, { display: true, size: SIZE.body, fit: o.hp ? 500 : 830 });
    if (o.hp) {
      const hero = run.heroes[0]!;
      label(this, 560, 62, t('hpOf', { hp: hero.hp, max: hero.max }), { size: SIZE.body });
      new HpBar(this, 560, 116, 220, hero.hp, hero.max, C.ok);
      styleBadge(this, 840, 84, run.style, run.tune);
    }
    const end = 890 + this.relicStrip(890, 84, run, o.onRelics);
    if (o.mats === false) return;
    // 煮物が多い時は、素材を右へ寄せて縮める
    const x = Math.max(1110, end + 16);
    matRow(this, x, 84, run.mats, 44, run.fine, (o.right ?? 1600) - x);
  }

  /** この煮会で付けている煮物の絵。押すと効果を出す。x は左端。onTap があれば、そちらを行う。置いた幅を返す */
  private relicStrip(x: number, y: number, run: Run, onTap?: () => void): number {
    const ids = [...new Set(run.relics)];
    if (!ids.length) {
      // 空の箱は出さない。付け替えられる画面では、持っている時だけ、開く札を数で出す
      if (!onTap || !session.hasRelics) return 0;
      button(this, { id: 'using', x: x + 110, y, w: 220, h: 130, text: relicsText(0, run.stew), size: SIZE.note, onTap });
      return 220;
    }
    // 4つからは小さくして、2段に並べる
    const small = ids.length > 3;
    const cols = small ? Math.ceil(ids.length / 2) : Math.max(1, ids.length);
    const step = small ? 60 : 72;
    const w = cols * step + 24;
    const strip = new Tile(this, { id: 'using', x: x + w / 2, y, w, h: 130, color: C.panel, onTap: onTap ?? (() => this.openRelics(run)) });
    ids.forEach((id, i) => {
      const at = ((i % cols) - (cols - 1) / 2) * step;
      const row = small ? (i < cols ? -28 : 28) : 0;
      // 賢者の丸薬は、残りの回数を出し、使い切ったら暗くする
      const pill = id === 'mix3';
      const n = pill ? revivesLeft(run) : countOf(run.relics, id);
      const num = pill || n > 1;
      // 数がある物は、絵を左上に寄せて、数と重ならないようにする
      const shift = num ? (small ? 6 : 8) : 0;
      strip.add(art(this, at - shift, row - shift, `relic_${id}`, (small ? 48 : 60) - shift).setAlpha(n ? 1 : 0.3));
      if (num) strip.add(label(this, at + step / 2 + 4, row + (small ? 12 : 24), small || pill ? `${n}` : t('times', { n }), { ox: 1, color: n ? C.ok : C.dim, edge: 10 }));
    });
    return w;
  }

  private openRelics(run: Run): void {
    const ids = [...new Set(run.relics)];
    const many = ids.length > 4;
    this.openOverlay(() => {
      panel(this, many ? 60 : 260, 100, W - (many ? 120 : 520), 880);
      label(this, W / 2, 170, t('relicsUsing'), { display: true, size: SIZE.body, ox: 0.5 });
      ids.forEach((id, i) => {
        const n = countOf(run.relics, id);
        const name = n > 1 ? t('join.items', { a: t(`relic.${id}`), b: t('times', { n }) }) : t(`relic.${id}`);
        const x = many ? 110 + (i % 2) * 870 : 310;
        const y = 290 + (many ? Math.floor(i / 2) * 132 : i * 150);
        art(this, x + 55, y, `relic_${id}`, 100);
        label(this, x + 126, y - 30, name, { size: SIZE.body });
        rich(this, x + 126, y + 30, relicAbout(id, n, isExtra(run.stew)), { color: C.mut, tips: false });
      });
      label(this, W / 2, 940, t('closeHint'), { ox: 0.5, color: C.mut });
    });
  }

  /** 壺の中身の一覧 */
  protected openInside(run: Run, jar: Gear): void {
    const list = jar.inside ?? [];
    this.openOverlay(() => {
      const h = 250 + Math.max(1, list.length) * 130;
      const top = (H - h) / 2;
      panel(this, 260, top, W - 520, h);
      label(this, W / 2, top + 70, t(`gear.${jar.k}`), { display: true, size: SIZE.body, ox: 0.5 });
      if (!list.length) label(this, W / 2, top + 180, t('jarEmpty'), { ox: 0.5, size: SIZE.body, color: C.mut });
      list.forEach((g, i) => {
        const y = top + 180 + i * 130;
        art(this, 360, y, `gear_${g.k}`, 100);
        label(this, 440, y - 30, t(`gear.${g.k}`), { size: SIZE.body });
        rich(this, 440, y + 28, gearAbout(statsOf(run.tune, run.style, run.stew, g), t('durabilityOf', { d: g.d, max: g.max })), { color: C.mut, tips: false });
      });
      label(this, W / 2, top + h - 44, t('closeHint'), { ox: 0.5, color: C.mut });
    });
  }

  /** コースのログ。1つの戦と、その後の小釜を1ページに出し、長ければ続きのページに分ける。stew がなければ、最後のページから */
  protected openLog(stew?: number): void {
    const X = 90;
    const INDENT = 90;
    const [TOP, LINE, ROWS] = [210, 50, 15];
    const opts = (r: LogRow) => (r.kind === 'head' ? { size: SIZE.body, wrap: W - 2 * X } : { wrap: W - 2 * X - INDENT });
    /** 見出しは、2行分の高さを使う */
    const high = (r: LogRow) => lineCount(r.text, opts(r)) + (r.kind === 'head' ? 1 : 0);
    const pages = logPages(logBlocks(session.log), ROWS, high);
    const first = (n: number) => pages.findIndex((p) => p.stew === n);
    // その煮会がなければ、最初のページ
    let at = stew === undefined ? pages.length - 1 : Math.max(0, first(stew));
    this.openOverlay(() => {
      // 板を押しても閉じないようにする
      panel(this, PAD, 10, W - 2 * PAD, H - 20).setInteractive();
      button(this, { id: 'logClose', x: W - PAD - 150, y: 95, w: 240, h: 130, text: t('log.close'), onTap: () => this.closeOverlay() });
      const page = pages[at];
      if (!page) return void label(this, W / 2, H / 2, t('log.none'), { ox: 0.5, size: SIZE.body, color: C.mut });
      const go = (to: number) => () => {
        at = to;
        this.redraw();
      };
      const jump = (n: number) => (first(n) < 0 ? null : go(first(n)));
      button(this, { id: 'logPrevStew', x: 220, y: 95, w: 260, h: 130, text: t('log.prevStew'), onTap: jump(page.stew - 1) });
      button(this, { id: 'logPrev', x: 510, y: 95, w: 280, h: 130, text: t('log.prev'), onTap: at > 0 ? go(at - 1) : null });
      label(this, 765, 95, t('log.page', { n: at + 1, all: pages.length }), { ox: 0.5, size: SIZE.body, color: C.mut });
      button(this, { id: 'logNext', x: 1020, y: 95, w: 280, h: 130, text: t('log.next'), onTap: at < pages.length - 1 ? go(at + 1) : null });
      button(this, { id: 'logNextStew', x: 1310, y: 95, w: 260, h: 130, text: t('log.nextStew'), onTap: jump(page.stew + 1) });
      let y = TOP;
      for (const r of page.rows) {
        const head = r.kind === 'head';
        const color = r.tone === 'good' ? C.ok : r.tone === 'bad' ? C.hot : r.kind === 'sub' ? C.mut : C.ink;
        if (r.n !== undefined) label(this, X, y + LINE / 2, `${r.n}`, { color: C.dim });
        rich(this, X + (head ? 0 : INDENT), y + (head ? (y > TOP ? 26 : 10) : 0), r.text, { ...opts(r), color, oy: 0, tips: false, gap: LINE / (head ? SIZE.body : SIZE.note) });
        y += high(r) * LINE;
      }
    }, true);
  }

  /** その煮会のログがあるか */
  protected hasLog(stew: number): boolean {
    return session.log.some((e) => 'stew' in e && e.stew === stew);
  }

  /** 無限煮会の新しい要素の説明。go があれば、読んでから進むボタンを置く */
  protected openExtraGuide(go?: () => void): void {
    const rows = [tr('help.extra.road'), tr('help.extra.fine'), tr('help.extra.mix'), tr('help.extra.brew'), tr('help.extra.jar'), tr('help.extra.relic'), tr('help.extra.end')].map((s): Row => [s, C.ink]);
    this.openOverlay(() => {
      panel(this, 160, 60, W - 320, 960);
      label(this, W / 2, 140, t('extraGuide'), { display: true, size: SIZE.lead, ox: 0.5 });
      paragraphs(this, 230, 250, rows, flow(rows, 86, go ? 610 : 670));
      if (go) button(this, { id: 'extra_go', x: W / 2, y: 920, w: 660, h: 140, text: t('extraGuide.go'), primary: true, size: SIZE.lead, onTap: go });
      else label(this, W / 2, 950, t('closeHint'), { ox: 0.5, color: C.mut });
    }, true);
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
      if (now) now.press();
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
