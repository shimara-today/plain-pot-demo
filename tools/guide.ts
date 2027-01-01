/**
 * 絵の説明書を作る。実際の画面に、矢印と短い説明を重ねる。
 * 使い方：npm run guide（先にビルドもする）。出力は public/guide/。文章は src/i18n/texts/guide.csv
 * 指す場所はゲームが持つ部品の名前から取るので、画面の配置を変えたら、作り直すだけでよい。
 * 説明が、ほかの説明や指す物と重なったら失敗にする。
 */
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { DEFAULT_TUNE } from '../src/core/data/tune.ts';
import { C, css, H, W } from '../src/game/theme.ts';
import { hits, type Rect } from '../src/game/ui/spots.ts';
import { closeAll, launch, type Saved } from './play.ts';
import { battle, boss, camp, endless, LANGS, play, pot, type Lang } from './scenes.ts';
import { serveDist } from './serve.ts';
import { readRows } from './textsCsv.ts';

const OUT = 'public/guide';
/** 画面の上の題と、下の説明に使う高さ */
const HEAD = 150;
const FOOT = 190;
/** 書き出す画像の幅。描く時は画面と同じ 1920 */
const SCALE = 0.75;

const NUMBERS = { flow: { n: DEFAULT_TUNE.fights }, pot: { n: DEFAULT_TUNE.wasteHp, a: DEFAULT_TUNE.rank2, b: DEFAULT_TUNE.rank3 } };
const rows = new Map(readRows('guide').map((r) => [r.key, r]));
const text = (lang: Lang, key: string): string => {
  const row = rows.get(key);
  if (!row) throw new Error(`guide.csv に ${key} がない`);
  const numbers: Record<string, number> = { ...NUMBERS[key.split('.')[0] as keyof typeof NUMBERS] };
  return row[lang].replace(/\{(\w+)\}/g, (_, k: string) => `${numbers[k] ?? k}`);
};

type Tiles = Record<string, [x: number, y: number, height: number, width: number]>;
/** 指す所。部品の名前（いくつか並べると、全部を囲む）と、その中の一部（左、上、幅、高さの割合） */
interface Spot {
  of: string[];
  part?: [x: number, y: number, w: number, h: number];
}
/** 部品になっていない物は、画面の中の場所（1920×1080）で書く */
type Target = Spot | Rect;
/** 説明1つ。y は画面の上の端が 0。負なら題の横、1080 より大きければ画面の下 */
interface Note {
  key: string;
  at: Target;
  x: number;
  y: number;
  w: number;
}
interface Sheet {
  key: string;
  saved: Saved;
  press: string[];
  notes: Note[];
}

/** 装備の札の、左上の印と、下の丸 */
const MARK: Spot['part'] = [0, 0, 0.34, 0.24];
const RING: Spot['part'] = [0.3, 0.76, 0.4, 0.24];

const SHEETS: Sheet[] = [
  {
    key: 'battle',
    saved: battle,
    press: ['gear1'],
    notes: [
      { key: 'move', at: { of: ['foe0'], part: [0.1, 0, 0.8, 0.2] }, x: 740, y: 20, w: 620 },
      { key: 'hp', at: { x: 415, y: 650, width: 225, height: 62 }, x: 760, y: 560, w: 600 },
      { key: 'act', at: { of: ['act'] }, x: 1420, y: 250, w: 470 },
      { key: 'gear', at: { of: ['gear1'] }, x: 30, y: 1110, w: 520 },
      { key: 'uses', at: { of: ['gear3'], part: RING }, x: 620, y: 1110, w: 860 },
    ],
  },
  {
    key: 'forge',
    saved: camp,
    press: ['mat_fang', 'mat_fang', 'gear0'],
    notes: [
      { key: 'mats', at: { of: ['slot0', 'slot1'] }, x: 330, y: 190, w: 640 },
      { key: 'repair', at: { of: ['repair'] }, x: 660, y: 560, w: 800 },
      { key: 'gear', at: { of: ['gear0'] }, x: 30, y: 1110, w: 400 },
      { key: 'change', at: { of: ['gear1'], part: MARK }, x: 470, y: 1110, w: 760 },
      { key: 'fit', at: { of: ['gear3'], part: MARK }, x: 1270, y: 1110, w: 620 },
    ],
  },
  {
    key: 'craft',
    saved: camp,
    press: ['mat_fang', 'mat_core'],
    notes: [
      { key: 'mats', at: { of: ['slot0', 'slot1'] }, x: 330, y: 190, w: 620 },
      { key: 'make', at: { of: ['craft'] }, x: 500, y: 620, w: 620 },
      { key: 'save', at: { of: ['forecast'] }, x: 1020, y: 30, w: 440 },
      { key: 'leave', at: { of: ['leave'] }, x: 1230, y: 1110, w: 660 },
    ],
  },
  {
    key: 'pot',
    saved: pot,
    press: ['minus_core'],
    notes: [
      { key: 'rest', at: { x: 1325, y: 288, width: 265, height: 76 }, x: 1250, y: 20, w: 640 },
      { key: 'add', at: { x: 250, y: 391, width: 380, height: 130 }, x: 310, y: 160, w: 620 },
      { key: 'rank', at: { x: 655, y: 572, width: 250, height: 56 }, x: 1150, y: 560, w: 740 },
      { key: 'cook', at: { of: ['brew'] }, x: 660, y: 1110, w: 600 },
    ],
  },
  {
    key: 'relics',
    saved: camp,
    press: ['settings', 'title', 'relics'],
    notes: [
      { key: 'slots', at: { x: 35, y: 40, width: 430, height: 90 }, x: 620, y: 20, w: 740 },
      { key: 'style', at: { of: ['style'] }, x: 1000, y: 380, w: 860 },
      { key: 'on', at: { of: ['fang1', 'hide1'] }, x: 30, y: 640, w: 900 },
      { key: 'new', at: { x: 970, y: 576, width: 440, height: 232 }, x: 1000, y: 880, w: 600 },
      { key: 'seen', at: { x: 40, y: 806, width: 440, height: 232 }, x: 30, y: 1110, w: 900 },
    ],
  },
  {
    key: 'road',
    saved: endless,
    press: [],
    notes: [
      { key: 'pick', at: { x: 690, y: 205, width: 540, height: 80 }, x: 620, y: 20, w: 620 },
      { key: 'strong', at: { x: 108, y: 318, width: 285, height: 240 }, x: 30, y: 20, w: 560 },
      { key: 'fine', at: { x: 330, y: 652, width: 400, height: 54 }, x: 30, y: 1110, w: 640 },
      { key: 'event', at: { of: ['road1'] }, x: 1290, y: 20, w: 560 },
      { key: 'lv', at: { x: 738, y: 738, width: 85, height: 54 }, x: 710, y: 1110, w: 900 },
    ],
  },
];

const middle = (r: Rect) => ({ x: r.x + r.width / 2, y: r.y + r.height / 2 });
const near = (n: number, from: number, size: number) => Math.min(Math.max(n, from), from + size);

function rectOf(at: Target, tiles: Tiles): Rect {
  if (!('of' in at)) return at;
  const all = at.of.flatMap((id) => {
    const [x, y, h, w] = tiles[id] ?? [];
    // 押せない間の部品は、名前が出ない
    return x === undefined ? [] : [{ x: x - w! / 2, y: y! - h! / 2, width: w!, height: h! }];
  });
  if (!all.length) throw new Error(`${at.of.join()} が画面にない（あるのは ${Object.keys(tiles).join()}）`);
  const x = Math.min(...all.map((r) => r.x));
  const y = Math.min(...all.map((r) => r.y));
  const width = Math.max(...all.map((r) => r.x + r.width)) - x;
  const height = Math.max(...all.map((r) => r.y + r.height)) - y;
  const [px, py, pw, ph] = at.part ?? [0, 0, 1, 1];
  return { x: x + width * px, y: y + height * py, width: width * pw, height: height * ph };
}

const inside = (p: { x: number; y: number }, r: Rect) => p.x > r.x && p.x < r.x + r.width && p.y > r.y && p.y < r.y + r.height;

/** 説明の端から、指す物の端までの線。重なりと、ほかの説明を横切る線は誤りとして返す */
function arrowsOf(labels: readonly Rect[], targets: readonly Rect[]): { lines: [number, number, number, number][]; wrong: string[] } {
  const wrong: string[] = [];
  const lines = labels.map((label, i): [number, number, number, number] => {
    const to = targets[i]!;
    const c = middle(label);
    const x2 = near(c.x, to.x + Math.min(40, to.width / 2), Math.max(0, to.width - 80));
    const y2 = near(c.y, to.y + Math.min(40, to.height / 2), Math.max(0, to.height - 80));
    // 斜めになりすぎないよう、相手に近い所から出す
    const x1 = near(x2, label.x + 40, label.width - 80);
    const y1 = near(y2, label.y + 20, label.height - 40);
    // 指す物の中ではなく、端で止める
    const edge = (r: Rect, px: number, py: number, qx: number, qy: number) => {
      const t = Math.min(qx === px ? Infinity : ((qx > px ? r.x + r.width : r.x) - px) / (qx - px), qy === py ? Infinity : ((qy > py ? r.y + r.height : r.y) - py) / (qy - py));
      return [px + (qx - px) * t, py + (qy - py) * t] as const;
    };
    const [ax, ay] = edge(label, x1, y1, x2, y2);
    const [bx, by] = edge(to, x2, y2, x1, y1);
    if (Math.hypot(bx - ax, by - ay) < 40) wrong.push(`${i + 1}つ目の矢印が短い`);
    labels.forEach((other, j) => {
      if (j > i && hits(label, other, 8)) wrong.push(`${i + 1}つ目と${j + 1}つ目の説明が重なる`);
      if (j !== i && Array.from({ length: 21 }, (_, k) => k / 20).some((t) => inside({ x: ax + (bx - ax) * t, y: ay + (by - ay) * t }, other))) wrong.push(`${i + 1}つ目の矢印が${j + 1}つ目の説明を横切る`);
    });
    targets.forEach((other, j) => hits(label, other, 4) && wrong.push(`${i + 1}つ目の説明が、${j + 1}つ目の指す物に重なる`));
    if (label.x < 0 || label.x + label.width > W || label.y + label.height > HEAD + H + FOOT || label.y < 0) wrong.push(`${i + 1}つ目の説明がはみ出す`);
    return [ax, ay, bx, by];
  });
  return { lines, wrong };
}

const file = (path: string, type: string) => `data:${type};base64,${readFileSync(path).toString('base64')}`;
/** ゲームに入れた字だけのフォントにはない字も使うので、元のフォントから描く */
const FONTS = (
  [
    ['Title', 'dela-gothic-one', '400'],
    ['Text', 'zen-kaku-gothic-new', '700'],
  ] as const
)
  .flatMap(([name, pkg, weight]) => (['latin', 'japanese'] as const).map((part) => `@font-face{font-family:${name}${part};src:url(${file(`node_modules/@fontsource/${pkg}/files/${pkg}-${part}-${weight}-normal.woff2`, 'font/woff2')})}`))
  .join('');
const STYLE = `${FONTS}
  body{margin:0;width:${W}px;background:${css(C.deep)};color:${css(C.ink)};font:700 44px/1.35 Textlatin,Textjapanese;position:relative;overflow:hidden}
  h1{position:absolute;margin:0;left:44px;top:0;line-height:${HEAD}px;font:400 68px/${HEAD}px Titlelatin,Titlejapanese;white-space:nowrap}
  h1 b{color:${css(C.gold)};font-weight:400;margin-right:34px}
  img,svg,p{position:absolute;margin:0}
  p{box-sizing:border-box;padding:14px 24px;background:${css(C.ink)};color:${css(C.dark)};border:6px solid ${css(C.gold)};text-wrap:balance;word-break:keep-all;overflow-wrap:anywhere;text-align:center}
`;

const { url, close } = await serveDist();

interface Shot {
  png: string;
  tiles: Tiles;
}
/** ゲームを動かして、画面の画像と、部品の場所を取る */
async function shoot(lang: Lang, saved: Saved, ids: readonly string[] = []): Promise<Shot> {
  const page = await launch({ viewport: { width: W, height: H } });
  const g = await play(page, url, lang, saved);
  await g.press('resume', ...ids);
  await page.mouse.move(5, 5);
  await page.waitForTimeout(300);
  await page.waitForFunction(() => document.querySelector('canvas')!.dataset.screen !== 'busy');
  const tiles = await page.evaluate(() => JSON.parse(document.querySelector('canvas')!.dataset.tiles!) as Tiles);
  const png = `data:image/png;base64,${(await page.screenshot()).toString('base64')}`;
  await page.context().browser()!.close();
  return { png, tiles };
}

const arrow = ([x1, y1, x2, y2]: readonly number[], both = false) =>
  [[css(C.deep), 22], [css(C.gold), 10]].map(([color, w], i) => `<line x1="${x1}" y1="${y1}" x2="${x2}" y2="${y2}" stroke="${color}" stroke-width="${w}" ${i ? `marker-end="url(#head)"${both ? ' marker-start="url(#head)"' : ''}` : ''}/>`).join('');
const svg = (height: number, body: string) =>
  `<svg width="${W}" height="${height}" style="left:0;top:0"><defs><marker id="head" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="5" markerHeight="5" orient="auto-start-reverse"><path d="M0 0 10 5 0 10z" fill="${css(C.gold)}"/></marker></defs>${body}</svg>`;

/** HTML を画像にする。measure は、文字の箱の大きさが決まってから描き足す物を返す */
async function draw(lang: Lang, n: number, key: string, height: number, body: string, measure: (labels: Rect[]) => string): Promise<void> {
  const page = await launch({ viewport: { width: W * SCALE, height: Math.round(height * SCALE) } });
  await page.setContent(`<html lang="${lang}"><style>${STYLE}html{zoom:${SCALE}}body{height:${height}px}</style><h1><b>${n}</b>${text(lang, key)}</h1>${body}</html>`);
  await page.evaluate(() => document.fonts.ready);
  const labels = await page.evaluate(
    (zoom) => [...document.querySelectorAll('p')].map((p) => p.getBoundingClientRect()).map((r) => ({ x: r.x / zoom, y: r.y / zoom, width: r.width / zoom, height: r.height / zoom })),
    SCALE,
  );
  await page.evaluate((more) => document.body.insertAdjacentHTML('beforeend', more), measure(labels));
  await page.screenshot({ path: join(OUT, `${n}_${key}_${lang}.png`) });
  await page.context().browser()!.close();
}

async function sheet(lang: Lang, n: number, { key, notes }: Sheet, { png, tiles }: Shot): Promise<void> {
  const down = (r: Rect): Rect => ({ ...r, y: r.y + HEAD });
  const targets = notes.map((x) => down(rectOf(x.at, tiles)));
  const body = `<img src="${png}" style="left:0;top:${HEAD}px;width:${W}px">` + notes.map((x) => `<p style="left:${x.x}px;top:${x.y + HEAD}px;width:${x.w}px">${text(lang, `${key}.${x.key}`)}</p>`).join('');
  await draw(lang, n, key, HEAD + H + FOOT, body, (labels) => {
    const { lines, wrong } = arrowsOf(labels, targets.map((r) => ({ ...r })));
    if (wrong.length) problems.push(...wrong.map((w) => `${n}_${key}_${lang}：${w}`));
    const box = (r: Rect, more: string) => `<rect x="${r.x - 6}" y="${r.y - 6}" width="${r.width + 12}" height="${r.height + 12}" ${more}/>`;
    // 指す所のほかを暗くする
    const shade = `<mask id="m"><rect y="${HEAD}" width="${W}" height="${H}" fill="#fff"/>${targets.map((r) => box(r, 'fill="#000"')).join('')}</mask><rect width="100%" height="100%" fill="${css(C.deep)}" opacity=".5" mask="url(#m)"/>`;
    return svg(HEAD + H + FOOT, shade + targets.map((r) => box(r, `fill="none" stroke="${css(C.gold)}" stroke-width="6"`)).join('') + lines.map((l) => arrow(l)).join('')) + '<style>p{z-index:1}</style>';
  });
}

/** 1枚目。5つの画面を、遊ぶ順に並べる。最後のほかは、2枚目からの画面を使う */
async function flow(lang: Lang, shots: readonly Shot[]): Promise<void> {
  const list = [...['battle', 'craft', 'pot', 'relics'].map((k) => shots[SHEETS.findIndex((s) => s.key === k)]!), await shoot(lang, boss)];
  const w = 560;
  const h = (w * H) / W;
  const spots = [[260, 0], [1100, 0], [40, 1], [680, 1], [1320, 1]] as const;
  const top = (r: number) => HEAD + 10 + r * 560;
  const body = (['battle', 'camp', 'pot', 'relics', 'next'] as const)
    .map((k, i) => {
      const [x, r] = spots[i]!;
      return `<img src="${list[i]!.png}" style="left:${x}px;top:${top(r)}px;width:${w}px;outline:6px solid ${css(C.line)}"><p style="left:${x - 6}px;top:${top(r) + h + 14}px;width:${w + 12}px;min-height:148px;padding:14px 8px;font-size:40px">${text(lang, `flow.${k}`)}</p>`;
    })
    .join('');
  await draw(lang, 1, 'flow', top(1) + h + 190, body, (labels) => {
    labels.forEach((a, i) => labels.slice(i + 1).some((b) => hits(a, b, 8)) && problems.push(`1_flow_${lang}：${i + 1}つ目の説明が重なる`));
    const mid = (r: number) => top(r) + h / 2;
    const loop = `<text x="960" y="${mid(0) - 44}" fill="${css(C.gold)}" text-anchor="middle" font-size="46">${text(lang, 'flow.loop')}</text>`;
    const down = [1380, labels[1]!.y + labels[1]!.height + 6, 420, top(1) - 14];
    return svg(top(1) + h + 190, arrow([846, mid(0), 1074, mid(0)], true) + loop + arrow(down) + [1, 2].map((i) => arrow([spots[i + 1]![0] + w + 10, mid(1), spots[i + 2]![0] - 12, mid(1)])).join(''));
  });
}

const problems: string[] = [];
mkdirSync(OUT, { recursive: true });
try {
  await Promise.all(
    LANGS.map(async (lang) => {
      const shots = await Promise.all(SHEETS.map((s) => shoot(lang, s.saved, s.press)));
      await Promise.all([flow(lang, shots), ...SHEETS.map((s, i) => sheet(lang, i + 2, s, shots[i]!))]);
    }),
  );
  if (problems.length) throw new Error(`絵の説明書の直す所：\n${problems.join('\n')}`);
  const pages = LANGS.map((lang) => {
    const images = [{ key: 'flow', notes: ['battle', 'camp', 'pot', 'relics', 'next'] }, ...SHEETS.map((s) => ({ key: s.key, notes: s.notes.map((x) => x.key) }))];
    const alt = (s: (typeof images)[number]) => [text(lang, s.key), ...s.notes.map((k) => text(lang, `${s.key}.${k}`))].join('. ').replaceAll('"', '&quot;');
    return `<main id="${lang}" lang="${lang}">\n${images.map((s, i) => `<img src="${i + 1}_${s.key}_${lang}.png" alt="${alt(s)}" loading="lazy">`).join('\n')}\n</main>`;
  });
  writeFileSync(
    join(OUT, 'index.html'),
    `<!doctype html>
<!-- npm run guide が作る。直接は直さない -->
<html lang="ja">
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${text('ja', 'name')} / ${text('en', 'name')}</title>
<style>
body { margin: 0; background: ${css(C.deep)}; }
main { display: none; max-width: ${W * SCALE}px; margin: 0 auto; }
main.on { display: block; }
img { display: block; width: 100%; margin-bottom: 24px; }
</style>
${pages.join('\n')}
<script>
var ja = location.hash ? location.hash === '#ja' : navigator.language.slice(0, 2) === 'ja';
document.getElementById(ja ? 'ja' : 'en').className = 'on';
</script>
</html>
`,
  );
  console.log(`${OUT}/ に書き出しました`);
} finally {
  await closeAll();
  close();
}
