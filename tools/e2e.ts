/**
 * dist を相対パスのまま配信し、実ブラウザでタイトルから大釜まで通して遊ぶ。
 * 使い方：npm run build && npm run e2e -- [画像の保存先]
 */
import { existsSync, globSync, mkdirSync, readFileSync } from 'node:fs';
import { createServer } from 'node:http';
import { homedir } from 'node:os';
import { extname, join } from 'node:path';
import { chromium, type Browser, type BrowserContextOptions, type Page } from 'playwright';
import type { Progress } from '../src/core/progress.ts';
import type { GearId } from '../src/core/data/gear.ts';
import type { MatId, Run } from '../src/core/types.ts';

const out = process.argv[2] ?? 'dist-e2e';
mkdirSync(out, { recursive: true });

const MIME: Record<string, string> = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.woff2': 'font/woff2', '.png': 'image/png' };
const server = createServer((req, res) => {
  // itch.io と同じく、サブフォルダで配信する
  const path = decodeURIComponent(new URL(req.url!, 'http://x').pathname).replace(/^\/html\/123\//, '');
  const file = join('dist', path || 'index.html');
  if (!req.url!.startsWith('/html/123/') || path.includes('..') || !existsSync(file)) return void res.writeHead(404).end();
  res.writeHead(200, { 'content-type': MIME[extname(file)] ?? 'application/octet-stream' }).end(readFileSync(file));
});
await new Promise<void>((r) => server.listen(0, '127.0.0.1', r));
const url = `http://127.0.0.1:${(server.address() as { port: number }).port}/html/123/`;

const check = (ok: unknown, what: string) => {
  if (!ok) throw new Error(`失敗：${what}`);
};
const cached = globSync(join(homedir(), '.cache/ms-playwright/chromium_headless_shell-*/*/chrome-headless-shell')).at(-1);
// 1つのブラウザで同時に描くと遅いので、検査ごとに分ける
const browsers: Browser[] = [];
/** webgl が false なら、WebGLのない端末と同じく Canvas で描かれる */
const open = async (options: BrowserContextOptions, webgl = false): Promise<Page> => {
  const args = webgl ? [] : ['--disable-gpu', '--disable-software-rasterizer'];
  const browser = await chromium.launch({ args, ...(cached ? { executablePath: cached } : {}) });
  browsers.push(browser);
  return (await browser.newContext(options)).newPage();
};
const started = Date.now();
const log = (s: string) => console.log(`${((Date.now() - started) / 1000).toFixed(1)}秒 ${s}`);

const CARD_X = (i: number) => 156 + i * 264;
const CARD_Y = 891;
const SCORE: Record<GearId, number> = { flame: 6, spike: 5, sword: 4, wand: 3, tonic: 2, shield: 1, fist: 0 };

async function playThrough(name: string, options: BrowserContextOptions, webgl: boolean): Promise<string> {
  const page = await open(options, webgl);
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(String(e)));
  page.on('console', (m) => m.type() === 'error' && errors.push(m.text()));
  page.on('requestfailed', (r) => errors.push(`読み込み失敗 ${r.url()}`));
  // 毎回同じ狩りになるように、乱数を固定する
  await page.addInitScript('{ let s = 7; Math.random = () => (s = (s * 48271) % 2147483647) / 2147483647; }');

  const run = () => page.evaluate(() => JSON.parse(localStorage.getItem('plain-pot/run') ?? 'null')?.run ?? null) as Promise<Run | null>;
  const progress = () => page.evaluate(() => JSON.parse(localStorage.getItem('plain-pot/progress') ?? 'null')) as Promise<Progress | null>;
  let b = { x: 0, y: 0, width: 0, height: 0 };
  const tap = async (x: number, y: number) => {
    const [px, py] = [b.x + (x / 1920) * b.width, b.y + (y / 1080) * b.height];
    await (options.hasTouch ? page.touchscreen.tap(px, py) : page.mouse.click(px, py));
  };
  const shot = (what: string) => page.screenshot({ path: join(out, `${name}_${what}.png`) });
  const screen = () => page.evaluate(() => document.querySelector('canvas')?.dataset.screen ?? '');
  /** 画面がその状態になり、押せるようになるまで待つ */
  const until = async (want: string) => {
    await page
      .waitForFunction((w) => document.querySelector('canvas')?.dataset.screen?.startsWith(w), want, { timeout: 8000 })
      .catch(async () => {
        await shot('failed');
        throw new Error(`失敗：${want} にならない（今は ${await screen()}）`);
      });
  };
  const load = async () => {
    await page.goto(url);
    await until('Title:');
    // 測るのは遅いので、読み込みごとに1回だけ
    b = (await page.locator('canvas').boundingBox())!;
  };

  await load();
  await shot('1_title');
  await tap(960, 490);
  await until('Battle:1-0-');
  await shot('2_battle');

  let reloaded = false;
  let shotCamp = false;
  let seen = '';
  for (;;) {
    const r = await run();
    if (!r) break;
    const at = `${r.fight}戦目 ${r.phase}`;
    if (at !== seen) log(`${name} ${(seen = at)} 体力${r.heroes[0]!.hp} ${r.stats.uses}手`);
    if (r.phase === 'battle') {
      const order = [...r.gear].sort((a, b) => Number(a.d <= 0) - Number(b.d <= 0));
      const best = order.map((g, i) => ({ g, i })).filter(({ g }) => g.d > 0).sort((a, b) => SCORE[b.g.k] - SCORE[a.g.k]);
      const first = !r.stats.uses;
      // 最初の1手だけ盾を使い、攻撃低下の表示も確かめる
      const pick = (first && best.find(({ g }) => g.k === 'shield')) || best[0];
      await tap(CARD_X(pick ? pick.i : 6), CARD_Y);
      if (first) {
        await page.waitForTimeout(500);
        await shot('3_playing');
      } else await tap(1500, 700); // 演出の早送り
      const next = await run();
      check(!next || next.stats.uses === r.stats.uses + 1, '装備を1回だけ使う');
      if (!next) break;
      await until(next.phase === 'battle' ? `Battle:${next.fight}-${next.stats.uses}-` : `Camp:${next.fight}-`);
      if (first) await shot('4_weakened');
      if (!reloaded && next.fight === 2 && next.phase === 'battle') {
        reloaded = true;
        await load();
        check(JSON.stringify(await run()) === JSON.stringify(next), '読み直しても途中経過が同じ');
        await shot('5_resume');
        await tap(670, 490);
        await until(`Battle:2-${next.stats.uses}-`);
      }
      continue;
    }
    if (!shotCamp) await shot('6_camp');
    shotCamp = true;
    const base = `Camp:${r.fight}-${r.stats.repair}-${r.stats.craft}-`;
    const put = async (...ks: MatId[]) => {
      for (const [i, k] of ks.entries()) {
        await tap(240 + ['fang', 'hide', 'core'].indexOf(k) * 340, 590);
        await until(base + ks.slice(0, i + 1).join('+'));
      }
    };
    const pair = ([['fang', 'core'], ['fang', 'hide'], ['hide', 'core']] as const).find(([a, b]) => r.mats[a] && r.mats[b]);
    const damaged = r.gear.findIndex((g) => g.d < g.max && ((g.k === 'sword' && r.mats.fang > 1) || (g.k === 'shield' && r.mats.hide > 1)));
    if (damaged >= 0 && !r.stats.repair) {
      const k = r.gear[damaged]!.k === 'sword' ? 'fang' : 'hide';
      await put(k, k);
      await shot('7_repair');
      await tap(CARD_X(damaged), CARD_Y);
      await until(`Camp:${r.fight}-1-`);
    } else if (pair && r.stats.craft < 4) {
      await put(...pair);
      const full = r.gear.length >= 6;
      await shot(full ? '9_swap' : '8_craft');
      const worst = r.gear.reduce((w, g, i) => (g.d < r.gear[w]!.d ? i : w), 0);
      await (full ? tap(CARD_X(worst), CARD_Y) : tap(780, 330));
      await until(`Camp:${r.fight}-${r.stats.repair}-${r.stats.craft + 1}-`);
    } else {
      await tap(1756, CARD_Y);
      await until(`Battle:${r.fight + 1}-`);
      if (r.fight === 4) await shot('10_boss');
    }
  }
  const p = (await progress())!;
  check(p.plays === 1, '狩りが1回だけ記録される');
  await until('Result:');
  await shot('11_result');
  if (p.owned.length) {
    await tap(1560, 920);
    await until('Relics:');
    await shot('12_relics');
    const id = p.owned[0]!;
    await tap(265 + ['fang', 'hide', 'core', 'mix'].indexOf(id.slice(0, -1)) * 465, 320 + (Number(id.slice(-1)) - 1) * 296);
    await page.waitForFunction(() => document.querySelector('canvas')?.dataset.screen === 'Relics:', null, { timeout: 8000 });
    check((await progress())!.equipped.length === 0, 'レリックを外したことが保存される');
  }
  check(!errors.length, `エラー：\n${errors.join('\n')}`);
  return `${name}：通しプレイ成功（${p.wins ? '勝ち' : '負け'}、${p.owned.join()}）`;
}

/** キーボードだけで狩りを始めて、1手進める */
async function keyboard(): Promise<string> {
  const page = await open({ viewport: { width: 1280, height: 720 } });
  const until = (want: string) =>
    page.waitForFunction((w) => document.querySelector('canvas')?.dataset.screen?.startsWith(w), want, { timeout: 8000 });
  await page.goto(url);
  await until('Title:');
  await page.keyboard.press('ArrowDown');
  await page.waitForTimeout(100);
  await page.screenshot({ path: join(out, 'key_focus.png') });
  await page.keyboard.press('Enter');
  await until('Battle:1-0-');
  await page.keyboard.press('1');
  await until('Battle:1-1-');
  await page.keyboard.press('Escape');
  await until('Title:');
  return 'キーボード：成功';
}

async function portrait(): Promise<string> {
  const page: Page = await open({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true });
  await page.goto(url);
  await page.waitForTimeout(300);
  check(await page.locator('#rotate').isVisible(), '縦向きの案内が出る');
  return '縦向きの案内：成功';
}

const results = await Promise.allSettled([
  playThrough('pc', { viewport: { width: 1920, height: 1080 } }, true),
  playThrough('phone', { viewport: { width: 844, height: 390 }, deviceScaleFactor: 2, hasTouch: true, isMobile: true }, false),
  keyboard(),
  portrait(),
]);
await Promise.all(browsers.map((b) => b.close()));
server.close();
for (const r of results) console.log(r.status === 'fulfilled' ? r.value : `${r.reason}`);
process.exitCode = results.every((r) => r.status === 'fulfilled') ? 0 : 1;
