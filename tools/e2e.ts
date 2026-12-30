/**
 * dist を相対パスのまま配信し、実ブラウザで遊ぶ。煮1回、コースの通し、追い煮、特殊な煮物、デバッグ画面を確かめる。
 * 使い方：npm run build && npm run e2e -- [画像の保存先] [検査の名前…]
 */
import { existsSync, globSync, mkdirSync, readFileSync } from 'node:fs';
import { createServer } from 'node:http';
import { homedir } from 'node:os';
import { extname, join } from 'node:path';
import { chromium, type Browser, type BrowserContextOptions, type Page } from 'playwright';
import { startBattle } from '../src/core/battle.ts';
import { REFORGE, type GearId } from '../src/core/data/gear.ts';
import type { RelicId } from '../src/core/data/relics.ts';
import { DEFAULT_TUNE, type Tune } from '../src/core/data/tune.ts';
import { emptyCourse, emptyProgress, type Progress, type StewRecord } from '../src/core/progress.ts';
import { newRun } from '../src/core/run.ts';
import { slotsOf } from '../src/core/style.ts';
import { MAT_IDS, type MatId, type Run } from '../src/core/types.ts';
import { potMats } from '../src/core/cauldron.ts';
import { RUN_VERSION } from '../src/platform/save.ts';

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
const SCORE: Record<GearId, number> = {
  blaze: 15, flint: 14, bone: 13, blood: 12, flame: 11, leather: 10, sword: 9, wand: 8, cinder: 7,
  pray: 6, spike: 5, needle: 4, tusk: 3, tonic: 2, shield: 1, fist: 0,
};

const PC: BrowserContextOptions = { viewport: { width: 1920, height: 1080 } };
const PHONE: BrowserContextOptions = { viewport: { width: 844, height: 390 }, deviceScaleFactor: 2, hasTouch: true, isMobile: true };

interface Saved {
  run?: Run;
  progress?: Progress;
  tune?: Tune;
}

/** ページを開き、画面の座標で押す道具をまとめる */
async function openGame(name: string, options: BrowserContextOptions, webgl: boolean, query = '', saved: Saved = {}) {
  const page = await open(options, webgl);
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(String(e)));
  page.on('console', (m) => m.type() === 'error' && errors.push(m.text()));
  page.on('requestfailed', (r) => errors.push(`読み込み失敗 ${r.url()}`));
  // 毎回同じ狩りになるように、乱数を固定する。保存は、最初に開いた時だけ入れる
  const store: Record<string, unknown> = {
    'plain-pot/run': saved.run && { version: RUN_VERSION, run: saved.run },
    'plain-pot/progress': saved.progress,
    'plain-pot/debug-tune': saved.tune,
  };
  await page.addInitScript((entries) => {
    let s = 7;
    Math.random = () => (s = (s * 48271) % 2147483647) / 2147483647;
    if (sessionStorage.getItem('ready')) return;
    sessionStorage.setItem('ready', '1');
    for (const [k, v] of entries) localStorage.setItem(k, v);
  }, Object.entries(store).filter(([, v]) => v).map(([k, v]): [string, string] => [k, JSON.stringify(v)]));

  const read = (key: string) => page.evaluate((k) => JSON.parse(localStorage.getItem(k) ?? 'null'), key);
  let b = { x: 0, y: 0, width: 0, height: 0 };
  const g = {
    page,
    run: async () => ((await read('plain-pot/run'))?.run ?? null) as Run | null,
    progress: async () => (await read('plain-pot/progress')) as Progress,
    tap: async (x: number, y: number) => {
      const [px, py] = [b.x + (x / 1920) * b.width, b.y + (y / 1080) * b.height];
      await (options.hasTouch ? page.touchscreen.tap(px, py) : page.mouse.click(px, py));
    },
    hover: (x: number, y: number) => page.mouse.move(b.x + (x / 1920) * b.width, b.y + (y / 1080) * b.height),
    shot: (what: string) => page.screenshot({ path: join(out, `${name}_${what}.png`) }),
    screen: () => page.evaluate(() => document.querySelector('canvas')?.dataset.screen ?? ''),
    /** 画面がその状態になり、押せるようになるまで待つ。exact なら完全に同じになるまで */
    until: async (want: string, exact = false) => {
      await page
        .waitForFunction(
          ([w, same]) => {
            const now = document.querySelector('canvas')?.dataset.screen ?? '';
            return same ? now === w : now.startsWith(w as string);
          },
          [want, exact] as const,
          // GPUなしの WebGL は遅い
          { timeout: webgl ? 25000 : 8000 },
        )
        .catch(async () => {
          await g.shot('failed');
          throw new Error(`失敗：${name} が ${want} にならない（今は ${await g.screen()}）`);
        });
    },
    load: async () => {
      await page.goto(url + query);
      await g.until('Title:');
      // 測るのは遅いので、読み込みごとに1回だけ
      b = (await page.locator('canvas').boundingBox())!;
    },
    /** エラーがないことを確かめて、ブラウザを閉じる。開いたままだと、残りの検査が遅くなる */
    done: async () => {
      check(!errors.length, `${name} のエラー：\n${errors.join('\n')}`);
      await page.context().browser()!.close();
    },
  };
  await g.load();
  return g;
}
type Game = Awaited<ReturnType<typeof openGame>>;

/** タイトルから流儀を選んで、1煮目を始める */
async function begin(g: Game, shot = false): Promise<void> {
  await g.tap(960, 510);
  await g.until('Style:', true);
  await pickStyle(g, shot);
}

async function pickStyle(g: Game, shot = false): Promise<void> {
  const offer = (await g.progress()).course.offer;
  await g.tap(360, 510);
  await g.until(`Style:${offer[0]}`, true);
  if (shot) await g.shot('style');
  await g.tap(960, 960);
  await g.until('Battle:1-0-');
  check((await g.run())!.style === offer[0], '選んだ流儀で始まる');
}

/** 煮を最後の戦まで遊ぶ。first なら、途中の撮影と読み直しもする */
async function hunt(g: Game, name: string, first: boolean): Promise<void> {
  const { tap, shot, until } = g;
  let reloaded = !first;
  let shotCamp = !first;
  let seen = '';
  for (;;) {
    const r = await g.run();
    if (!r || r.phase === 'pot') return;
    const at = `${r.stew}煮目 ${r.fight}戦目 ${r.phase}`;
    if (at !== seen) log(`${name} ${(seen = at)} 体力${r.heroes[0]!.hp} ${r.stats.uses}手`);
    if (r.phase === 'battle') {
      const order = [...r.gear].sort((a, b) => Number(a.d <= 0) - Number(b.d <= 0));
      const best = order.map((x, i) => ({ g: x, i })).filter((x) => x.g.d > 0).sort((a, b) => SCORE[b.g.k] - SCORE[a.g.k]);
      const opening = first && !r.stats.uses;
      // 最初の1手だけ盾を使い、気弱の表示も確かめる
      const pick = (opening && best.find((x) => x.g.k === 'shield')) || best[0];
      await tap(CARD_X(pick ? pick.i : 6), CARD_Y);
      if (opening) {
        await g.page.waitForTimeout(300);
        await shot('3_playing');
      } else await tap(1500, 740); // 演出の早送り
      const next = await g.run();
      check(!next || next.stats.uses === r.stats.uses + 1, '装備を1回だけ使う');
      if (!next) return;
      await until(next.phase === 'battle' ? `Battle:${next.fight}-${next.stats.uses}-` : next.phase === 'camp' ? `Camp:${next.fight}-` : 'Pot:');
      if (opening) await shot('4_weakened');
      if (!reloaded && next.fight === 2 && next.phase === 'battle') {
        reloaded = true;
        await g.load();
        check(JSON.stringify(await g.run()) === JSON.stringify(next), '読み直しても途中経過が同じ');
        await shot('5_resume');
        await tap(670, 510);
        await until(`Battle:2-${next.stats.uses}-`);
      }
      continue;
    }
    if (!shotCamp) await shot('6_camp');
    shotCamp = true;
    const done = r.stats.repair + r.stats.reforge;
    const base = `Camp:${r.fight}-${done}-${r.stats.craft}-`;
    const put = async (...ks: MatId[]) => {
      for (const [i, k] of ks.entries()) {
        await tap(240 + MAT_IDS.indexOf(k) * 340, 590);
        await until(base + ks.slice(0, i + 1).join('+'), true);
      }
    };
    const pair = ([['fang', 'core'], ['fang', 'hide'], ['hide', 'core']] as const).find(([a, b]) => r.mats[a] && r.mats[b]);
    const damaged = r.gear.findIndex((x) => x.d < x.max && ((x.k === 'sword' && r.mats.fang > 1) || (x.k === 'shield' && r.mats.hide > 1)));
    const forge = r.gear.flatMap((x, i) => MAT_IDS.filter((m) => r.mats[m] > 1 && REFORGE[x.k]?.[m]).map((m) => ({ i, m }))).at(0);
    if (damaged >= 0 && !r.stats.repair) {
      const k = r.gear[damaged]!.k === 'sword' ? 'fang' : 'hide';
      await put(k, k);
      if (first) await shot('7_repair');
      await tap(CARD_X(damaged), CARD_Y);
      await until(`Camp:${r.fight}-${done + 1}-`);
    } else if (forge && !r.stats.reforge) {
      await put(forge.m, forge.m);
      await tap(CARD_X(forge.i), CARD_Y);
      await until(`${base}${forge.m}+${forge.m}!${forge.i}`, true);
      if (first) await shot('7_reforge');
      await tap(780, 440);
      await until(`Camp:${r.fight}-${done + 1}-`);
    } else if (pair && r.stats.craft < 4) {
      await put(...pair);
      const full = r.gear.length >= slotsOf(r.tune, r.style);
      if (first) await shot(full ? '9_swap' : '8_craft');
      const worst = r.gear.reduce((w, x, i) => (x.d < r.gear[w]!.d ? i : w), 0);
      await (full ? tap(CARD_X(worst), CARD_Y) : tap(780, 300));
      await until(`Camp:${r.fight}-${done}-${r.stats.craft + 1}-`);
    } else {
      await tap(1756, CARD_Y);
      await until(`Battle:${r.fight + 1}-`);
      if (first && r.fight === r.path.length - 1) await shot('10_boss');
    }
  }
}

/** 煮込む画面。素材を1つ減らして戻してから、煮込む */
async function brew(g: Game, shot: string): Promise<void> {
  const r = (await g.run())!;
  await g.until('Pot:');
  await g.shot(shot);
  const have = potMats(r);
  const k = MAT_IDS.find((m) => have[m] > 0);
  if (k) {
    const x = 960 + (MAT_IDS.indexOf(k) - 1) * 520;
    const mark = (n: number) => `Pot:${MAT_IDS.map((m) => have[m] - (m === k ? n : 0)).join('-')}`;
    await g.tap(x - 100, 456);
    await g.until(mark(1), true);
    await g.tap(x + 100, 456);
    await g.until(mark(0), true);
  }
  await g.tap(960, 952);
  await g.until('Result:');
  check((await g.run()) === null, '煮込むと、途中経過がなくなる');
}

/** 読み直しを挟んで煮を1回。続けて煮物を外す。WebGL は遅いので3戦、もう一方は初期値の7戦で遊ぶ */
async function oneHunt(name: string, options: BrowserContextOptions, webgl: boolean): Promise<string> {
  const g = await openGame(name, options, webgl, webgl ? '?debug=1' : '', webgl ? { tune: { ...DEFAULT_TUNE, fights: 3 } } : {});
  if (!webgl) check(!(await g.page.locator('#debug-open').count()), 'ふだんはデバッグのボタンが出ない');
  await g.shot('1_title');
  // 遊び方と合成の図は、設定の中にある
  await g.tap(960, 740);
  await g.until('Settings:', true);
  await g.shot('1_settings');
  await g.tap(960, 420);
  await g.until('Settings:?', true);
  await g.shot('1_title_help');
  await g.tap(960, 1060);
  await g.until('Settings:', true);
  await g.tap(960, 620);
  await g.until('Settings:?', true);
  await g.shot('1_chart');
  await g.tap(960, 1070);
  await g.until('Settings:', true);
  await g.tap(1750, 84);
  await g.until('Title:', true);
  await begin(g, true);
  await g.shot('2_battle');
  await hunt(g, name, true);
  if ((await g.run())?.phase === 'pot') await brew(g, '11_pot');
  const p = await g.progress();
  check(p.plays === 1 && p.course.stews.length === 1, '煮が1回だけ記録される');
  await g.until('Result:');
  await g.shot('11_result');
  const id = p.course.owned[0];
  if (id) {
    await g.tap(1560, 920);
    await g.until(`Relics:${id}`);
    await g.shot('12_relics');
    await g.tap(265 + ['fang', 'hide', 'core', 'mix'].indexOf(id.slice(0, -1)) * 465, 320 + (Number(id.slice(-1)) - 1) * 296);
    await g.until('Relics:', true);
    check((await g.progress()).course.equipped.length === 0, '煮物を外したことが保存される');
  }
  await g.done();
  return `${name}：煮1回（${p.wins ? '勝ち' : '負け'}、${id ?? '煮物なし'}）成功`;
}

/** 短く、敵を弱くした設定で、3煮勝って成績まで進む */
async function wholeCourse(name: string, options: BrowserContextOptions): Promise<string> {
  const tune: Tune = { ...DEFAULT_TUNE, fights: 3, stews: DEFAULT_TUNE.stews.map(() => ({ hp: 0.6, atk: 0.5 })) };
  const g = await openGame(name, options, false, '?debug=1', { tune });
  await g.page.locator('#debug-open').waitFor();
  await begin(g);
  const offer = (await g.progress()).course.offer;
  for (let stew = 1; stew <= 3; stew++) {
    await g.until('Battle:1-0-');
    const r = (await g.run())!;
    check(r.stew === stew && r.style === offer[0], `${stew}煮目が同じ流儀で始まる`);
    await hunt(g, name, false);
    await brew(g, `pot_${stew}`);
    check((await g.progress()).wins === stew, `${stew}煮目に勝つ`);
    await g.shot(`result_${stew}`);
    if (stew === 3) break;
    await g.tap(960, 920);
    await g.until('Carry:', true);
    if (stew === 1) {
      // 煮と煮の間で閉じても、引き継ぎの画面から始められる
      await g.load();
      await g.shot('between');
      await g.tap(670, 510);
      await g.until('Carry:', true);
    }
    const chest = (await g.progress()).course.chest;
    const picks = chest.slice(-stew);
    for (const [n, x] of picks.entries()) {
      await g.tap(CARD_X(chest.indexOf(x)), CARD_Y);
      await g.until(`Carry:${picks.slice(0, n + 1).map((y) => y.id).join('+')}`, true);
    }
    await g.shot(`carry_${stew}`);
    await g.tap(960, 560);
    await g.until('Battle:1-0-');
    const next = (await g.run())!;
    check(next.gear.slice(-stew).map((x) => `${x.k}${x.d}`).join() === picks.map((x) => `${x.k}${x.d}`).join(), '選んだ装備を引き継ぐ');
  }
  await g.tap(960, 920);
  await g.until('Final:choose', true);
  await g.shot('choose');
  await g.tap(1560, 930);
  await g.page.waitForTimeout(200);
  check(!(await g.progress()).course.ended, '1回押しただけでは終わらない');
  await g.tap(1560, 930);
  await g.until('Final:', true);
  await g.shot('final');
  const p = await g.progress();
  check(p.course.ended, '2回押すと終える');
  check(p.course.stews.length === 3 && p.codex.length > 0, '3煮の記録と図鑑が残る');
  await g.tap(1560, 930);
  await g.until('Relics:');
  const [series, rank] = [p.codex[0]!.slice(0, -1), Number(p.codex[0]!.slice(-1))];
  const at = [262 + ['fang', 'hide', 'core', 'mix'].indexOf(series) * 465 + 167, 320 + (rank - 1) * 296 - 20] as const;
  await (options.hasTouch ? g.tap(...at) : g.hover(...at));
  await g.page.waitForTimeout(200);
  await g.shot('codex');
  await g.tap(1750, 84);
  await g.until('Final:');
  await g.tap(960, 930);
  await g.until('Style:', true);
  const after = await g.progress();
  check(!after.course.owned.length && !after.course.style && after.course.offer.length === 3, '新しいコースは、流儀を選ぶ所から');
  check(JSON.stringify(after.codex) === JSON.stringify(p.codex), '図鑑は残る');
  await g.done();
  return `${name}：コースの通し（3勝、図鑑${p.codex.length}）成功`;
}

const won = (relic: RelicId): StewRecord => ({ win: true, fight: 7, turns: 30, relic });
/** 途中の煮を作る */
function making(relics: RelicId[], stew: number, f: (r: Run) => void): Saved {
  const run = newRun(5, relics, DEFAULT_TUNE, stew);
  f(run);
  const stews = Array.from({ length: stew - 1 }, () => won('fang1'));
  return { run, progress: { ...emptyProgress(), codex: [...relics], course: { ...emptyCourse(), stews, owned: [...relics], equipped: [...relics] } } };
}

/** 賢者の石：1回だけ起き上がり、2回目は負ける。3煮目なので、そのまま成績へ */
async function revive(): Promise<string> {
  const g = await openGame('revive', PC, false, '', making(['mix3', 'fang1'], 3, (r) => {
    startBattle(r, ['dragon']);
    r.heroes[0]!.hp = 1;
  }));
  await g.tap(670, 510);
  await g.until('Battle:2-0-');
  await g.tap(890, 84);
  await g.until('Battle:2-0-0?', true);
  await g.shot('using');
  await g.tap(960, 1000);
  await g.until('Battle:2-0-0', true);
  await g.tap(CARD_X(6), CARD_Y);
  await g.page.waitForTimeout(900);
  await g.shot('up');
  await g.until('Battle:2-1-');
  const r = (await g.run())!;
  check(r.heroes[0]!.hp === 22 && r.revived, '体力半分で起き上がる');
  for (let i = 0; (await g.run()) && i < 12; i++) {
    const uses = (await g.run())!.stats.uses;
    await g.tap(CARD_X(6), CARD_Y);
    await g.tap(1500, 740);
    if (await g.run()) await g.until(`Battle:2-${uses + 1}-`);
  }
  await g.until('Final:');
  await g.shot('lost');
  const p = await g.progress();
  check(p.course.stews.length === 3 && !p.course.stews[2]!.win && !p.course.stews[2]!.relic, '3煮目に負けたら、煮物は出ない');
  await g.done();
  return '賢者の石と、3煮目の負け：成功';
}

/** 心臓炉：素材1つで鍛錬、合成。同じ素材の2つ目は入らない。装備の編集と回復も見る */
async function furnace(name: string, options: BrowserContextOptions): Promise<string> {
  const g = await openGame(name, options, false, '', making(['core3', 'core2', 'hide1'], 2, (r) => {
    r.phase = 'camp';
    r.mats = { fang: 3, hide: 1, core: 1 };
    r.loot = ['core', 'hide', 'hide', 'fang', 'fang', 'fang'];
    r.gear[0]!.d = 1;
    r.heroes[0]!.hp = 20;
    for (const k of ['flame', 'tonic'] as const) r.gear.push({ id: ++r.nextId, k, d: 5, max: 5, up: 0, lv: 0 });
  }));
  await g.tap(670, 510);
  await g.until('Camp:1-0-0-', true);
  await g.shot('camp');
  await g.tap(240, 590);
  await g.until('Camp:1-0-0-fang', true);
  await g.tap(240, 590);
  await g.page.waitForTimeout(200);
  check((await g.screen()) === 'Camp:1-0-0-fang', `同じ素材の2つ目は入らない（今は ${await g.screen()}）`);
  await g.shot('one');
  await g.tap(580, 590);
  await g.until('Camp:1-0-0-fang+hide', true);
  await g.shot('swap');
  await g.tap(360, 345);
  await g.until('Camp:1-0-0-fang', true);
  await g.tap(CARD_X(0), CARD_Y);
  await g.until('Camp:1-1-0-', true);
  check((await g.run())!.mats.fang === 2, '素材1つで鍛錬できる');

  await g.tap(240, 590);
  await g.until('Camp:1-1-0-fang', true);
  await g.tap(CARD_X(2), CARD_Y);
  await g.until('Camp:1-1-0-fang!2', true);
  await g.shot('forge');
  await g.tap(780, 440);
  await g.until('Camp:1-2-0-', true);
  const forged = (await g.run())!;
  check(forged.gear[2]!.k === 'tusk' && forged.mats.fang === 1, '素材1つで合成する');

  await g.tap(CARD_X(1), CARD_Y);
  await g.until('Camp:1-2-0-@1/6', true);
  await g.shot('edit');
  await g.tap(777, 440);
  await g.until('Camp:1-2-0-@2/6', true);
  await g.tap(573, 440);
  await g.until('Camp:1-2-0-@1/6', true);
  await g.tap(981, 440);
  await g.page.waitForTimeout(200);
  check((await g.run())!.gear.length === 6, '1回押しただけでは捨てない');
  await g.shot('sure');
  const before = (await g.run())!;
  await g.tap(981, 440);
  await g.until('Camp:1-2-0-', true);
  const after = (await g.run())!;
  check(after.gear.length === 5, '2回押すと捨てる');
  check(after.heroes[0]!.hp === before.heroes[0]!.hp + before.gear[1]!.d + 1, '残りの耐久+1だけ回復する');
  await g.tap(1530, 84);
  await g.until('Camp:1-2-0-?', true);
  await g.shot('help');
  await g.tap(960, 1060);
  await g.until('Camp:1-2-0-', true);

  await g.tap(1756, CARD_Y);
  await g.until('Battle:2-0-');
  await g.tap(1530, 84);
  await g.until('Battle:2-0-0?', true);
  await g.shot('battle_help');
  await g.done();
  return `${name}：心臓炉、合成、装備の編集：成功`;
}

/** 守り、気弱、トゲ、流儀、敵の予告は、乗せるか押すと説明が出る */
async function chips(name: string, options: BrowserContextOptions): Promise<string> {
  const g = await openGame(name, options, false, '', making([], 1, (r) => {
    startBattle(r, ['wolf', 'turtle']);
    r.style = 'guard';
    Object.assign(r.heroes[0]!, { block: 0, thorns: 2, weak: 3 });
    Object.assign(r.battle!.enemies[0]!, { weak: 4, guard: 0 });
    Object.assign(r.battle!.enemies[1]!, { weak: 3, guard: 6, step: 1 });
  }));
  await g.tap(670, 510);
  await g.until('Battle:2-0-');
  const tips: [string, number, number][] = [
    ['tip', 1380, 590],
    ['tip_thorns', 1350, 680],
    ['tip_weak', 1550, 680],
    ['tip_style', 980, 680],
    ['tip_bite', 1270, 200],
  ];
  for (const [what, x, y] of tips) {
    await (options.hasTouch ? g.tap(x, y) : g.hover(x, y));
    await g.page.waitForTimeout(200);
    await g.shot(what);
    if (options.hasTouch) {
      await g.tap(100, 300);
      await g.page.waitForTimeout(100);
    }
  }
  // 敵の予告を押すと、その敵を狙う。ほかの印では変わらない
  check((await g.screen()) === (options.hasTouch ? 'Battle:2-0-1' : 'Battle:2-0-0'), `狙う敵（今は ${await g.screen()}）`);
  if (!options.hasTouch) {
    await g.hover(CARD_X(2), CARD_Y);
    await g.page.waitForTimeout(200);
    await g.shot('tip_card');
  }
  await g.done();
  return `${name}：印と予告の説明：成功`;
}

/** 追い煮を遊びやすくする数値：敵は弱いまま、1煮3戦、出来事が出やすい */
const EASY_EXTRA: Tune = {
  ...DEFAULT_TUNE,
  stews: DEFAULT_TUNE.stews.map(() => ({ hp: 0.6, atk: 0.5 })),
  extra: { ...DEFAULT_TUNE.extra, fights: 4, hpGrow: 100, atkGrow: 100, eventChance: 60 },
};

/** 3煮に勝ったコース。煮物は重ねてある */
function cleared(): Progress {
  const chest = (['leather', 'tusk', 'bone', 'flame', 'tonic'] as const).map((k, i) => ({ id: i + 1, k, d: 1, max: 4, up: 1, lv: i % 3 }));
  const owned: RelicId[] = ['fang1', 'hide1', 'mix3'];
  return {
    ...emptyProgress(),
    codex: [...owned],
    plays: 3,
    wins: 3,
    best: 3,
    course: { ...emptyCourse(), stews: [won('fang1'), won('hide1'), won('mix3')], owned, equipped: [...owned], counts: { fang1: 3, hide1: 2, mix3: 1 }, style: 'guard', offer: ['guard'], chest },
  };
}

/** 追い煮の戦、行き先、出来事を、煮が終わるまで進む */
async function roam(g: Game, name: string): Promise<void> {
  const shots = new Set<string>();
  const once = async (what: string) => {
    if (!shots.has(what)) await g.shot(what);
    shots.add(what);
  };
  for (;;) {
    const r = await g.run();
    if (!r || r.phase === 'pot') return;
    if (r.phase === 'road') {
      await once('road');
      // 出来事があれば、先にそちらを見る
      const i = Math.max(0, r.road.findIndex((x) => 'event' in x));
      await g.tap(i ? 1400 : 520, 462);
      await g.until('event' in r.road[i]! ? `Road:event-${r.fight + 1}` : `Battle:${r.fight + 1}-`);
    } else if (r.phase === 'event') {
      await once(`event_${r.event}`);
      const at = { peddler: [1656, 600], spring: [628, 600], forge: [1292, 600], oddPot: [628, 600] }[r.event!] as [number, number];
      await g.tap(...at);
      await g.until(`Camp:${r.fight}-`);
      log(`${name} 出来事 ${r.event}`);
    } else if (r.phase === 'camp') {
      await once('camp');
      await g.tap(1756, CARD_Y);
      await g.until(r.road.length ? `Road:road-${r.fight}` : `Battle:${r.fight + 1}-`);
    } else {
      await once(r.battle!.enemies.length > 2 ? 'battle3' : 'battle');
      const order = [...r.gear].sort((a, b) => Number(a.d <= 0) - Number(b.d <= 0));
      const best = order.map((x, i) => ({ g: x, i })).filter((x) => x.g.d > 0).sort((a, b) => SCORE[b.g.k] - SCORE[a.g.k]);
      await g.tap(CARD_X(best[0] ? best[0].i : 6), CARD_Y);
      await g.tap(1500, 740);
      const next = await g.run();
      if (!next) return;
      await g.until(next.phase === 'battle' ? `Battle:${next.fight}-${next.stats.uses}-` : next.phase === 'camp' ? `Camp:${next.fight}-` : 'Pot:');
    }
  }
}

/** 3煮に勝った所から追い煮へ進み、4煮目に勝って、次の煮を始める */
async function extra(name: string, options: BrowserContextOptions): Promise<string> {
  const g = await openGame(name, options, false, '?debug=1', { progress: cleared(), tune: EASY_EXTRA });
  await g.shot('title');
  await g.tap(670, 510);
  await g.until('Final:choose', true);
  await g.tap(960, 930);
  await g.until('Carry:', true);
  await g.shot('carry');
  await g.tap(960, 560);
  await g.until('Road:');
  let r = (await g.run())!;
  check(r.stew === 4 && r.gear.length === 5 && r.gear.every((x) => x.d === x.max), '装備を全部持って、全回復して始まる');
  check(r.relics.filter((x) => x === 'fang1').length === 3, '煮物は重ねた数だけ効く');
  await roam(g, name);
  await brew(g, 'pot');
  await g.shot('result');
  check((await g.progress()).best === 4, '最高記録が残る');
  await g.tap(960, 920);
  await g.until('Final:choose', true);
  await g.shot('choose');
  await g.tap(960, 930);
  await g.until('Carry:', true);
  await g.tap(960, 560);
  await g.until('Road:');
  r = (await g.run())!;
  check(r.stew === 5 && r.path.at(-1)!.length === 2, '5煮目はボスに取り巻きが付く');
  await g.load();
  check(JSON.stringify(await g.run()) === JSON.stringify(r), '行き先の画面で閉じても、同じ行き先');
  await g.shot('title_resume');
  await g.done();
  return `${name}：追い煮の通し：成功`;
}

/** 追い煮の小釜：上質な素材、混ぜ鍛錬、入れ替え、合成の図、敵3体と強敵、敗北 */
async function extraCamp(name: string, options: BrowserContextOptions): Promise<string> {
  const state = making(['fang1', 'fang1', 'core3', 'core3', 'mix2'], 4, (r) => {
    r.phase = 'camp';
    r.mats = { fang: 2, hide: 3, core: 3 };
    r.fine = { fang: 1, hide: 1, core: 0 };
    r.loot = ['hide', 'core', 'fang'];
    r.lootFine = ['fang'];
    r.gear = (['sword', 'shield', 'wand', 'cinder', 'needle', 'tonic'] as const).map((k, i) => ({ id: i + 1, k, d: i < 3 ? 1 : 3, max: 3, up: 0, lv: i === 0 ? 2 : 0 }));
    r.road = [{ foes: [{ k: 'boar', strong: true }, { k: 'slime' }, { k: 'wolf' }] }, { event: 'oddPot' }];
    r.fight = 1;
    r.path = [['slime'], [], [], ['dragon']];
    r.battle = null;
  });
  const g = await openGame(name, options, false, '', state);
  await g.tap(670, 510);
  await g.until('Camp:1-0-0-', true);
  await g.shot('camp');
  if (!options.hasTouch) {
    await g.hover(CARD_X(0), CARD_Y);
    await g.page.waitForTimeout(200);
    await g.shot('tip_lv');
    await g.hover(100, 300);
  }
  const mat = (i: number) => g.tap(140 + i * 176, 590);
  // 上質な牙1つで鍛錬（心臓の丸煮があるので1つで済む）
  await mat(3);
  await g.until('Camp:1-0-0-fang*', true);
  await g.shot('fine');
  await g.tap(CARD_X(0), CARD_Y);
  await g.until('Camp:1-1-0-', true);
  let r = (await g.run())!;
  check(r.gear[0]!.plus?.atk === 3 && r.gear[0]!.lv >= 3 && r.fine.fang === 0, '上質な素材で補正が付き、段が上がる');
  await g.shot('repaired');
  // 違う素材2つ。枠がいっぱいなので、混ぜるか入れ替えるかを選ぶ
  await mat(1);
  await g.until('Camp:1-1-0-hide', true);
  await mat(2);
  await g.until('Camp:1-1-0-hide+core', true);
  await g.shot('two');
  await g.tap(CARD_X(1), CARD_Y);
  await g.until('Camp:1-1-0-hide+core!1', true);
  await g.shot('choice');
  await g.tap(630, 450);
  await g.until('Camp:1-2-0-', true);
  r = (await g.run())!;
  check(r.gear[1]!.plus?.heal === 2 && r.gear.length === 6, '混ぜ鍛錬で盾に回復が付く');
  // 減っていない装備は混ぜられないが、入れ替えはできる
  await mat(0);
  await g.until('Camp:1-2-0-fang', true);
  await mat(1);
  await g.until('Camp:1-2-0-fang+hide', true);
  await g.tap(CARD_X(3), CARD_Y);
  await g.until('Camp:1-2-0-fang+hide!3', true);
  await g.shot('choice_full');
  await g.tap(946, 450);
  await g.until('Camp:1-2-1-', true);
  await g.tap(CARD_X(1), CARD_Y);
  await g.until('Camp:1-2-1-@1/6', true);
  await g.shot('edit');
  await g.tap(1530, 84);
  await g.until('Camp:1-2-1-@1/6?', true);
  await g.shot('help');
  await g.tap(1540, 160);
  await g.page.waitForTimeout(200);
  await g.shot('chart');
  await g.tap(960, 1070);
  await g.until('Camp:1-2-1-@1/6', true);

  // 行き先へ進み、敵3体と強敵の戦い
  await g.tap(1756, CARD_Y);
  await g.until('Road:road-1');
  await g.shot('road');
  await g.tap(520, 462);
  await g.until('Battle:2-');
  await g.shot('strong');
  r = (await g.run())!;
  check(r.battle!.enemies.length === 3 && r.battle!.enemies[0]!.strong, '敵3体と強敵');
  await g.tap(890, 84);
  await g.page.waitForTimeout(200);
  await g.shot('using');
  await g.done();

  // 追い煮で負けると、何煮目まで挑んだかが出る
  const lost = await openGame(`${name}_lose`, options, false, '', making(['fang1'], 4, (x) => {
    startBattle(x, ['dragon']);
    // 追い煮のボスは最初の行動が決まっていないので、攻撃にしておく
    x.battle!.enemies[0]!.step = 0;
    x.road = [];
    x.heroes[0]!.hp = 1;
    x.path = [['slime'], ['slime'], ['slime'], ['slime'], ['dragon']];
  }));
  await lost.tap(670, 510);
  await lost.until('Battle:1-0-');
  await lost.tap(CARD_X(6), CARD_Y);
  await lost.until('Final:');
  await lost.shot('final');
  await lost.done();
  return `${name}：追い煮の小釜、混ぜ鍛錬、敵3体、敗北：成功`;
}

/** 4つの出来事の画面。上の選択肢を選ぶと、小釜へ進む */
async function events(name: string, options: BrowserContextOptions): Promise<string> {
  for (const event of ['peddler', 'spring', 'forge', 'oddPot'] as const) {
    const g = await openGame(`${name}_${event}`, options, false, '', making([], 4, (r) => {
      r.phase = 'event';
      r.event = event;
      r.fight = 1;
      r.battle = null;
      r.mats = { fang: 3, hide: 1, core: 2 };
      r.heroes[0]!.hp = 30;
    }));
    await g.tap(670, 510);
    await g.until('Road:event-1', true);
    await g.shot('event');
    if (event === 'forge') {
      await g.tap(CARD_X(1), CARD_Y);
      await g.until('Road:event-1@1', true);
      await g.shot('picked');
    }
    await g.tap(...({ peddler: [264, 600], spring: [628, 600], forge: [628, 600], oddPot: [628, 600] }[event] as [number, number]));
    await g.until('Camp:1-', false);
    await g.shot('after');
    const r = (await g.run())!;
    check(r.phase === 'camp' && r.road.length === 2 && !r.event, `${event} の後は小釜`);
    await g.done();
  }
  return `${name}：4つの出来事：成功`;
}

/** デバッグ画面の項目を一通り操作する */
async function debugPanel(): Promise<string> {
  const g = await openGame('debug', PC, false, '?debug=1');
  const { page } = g;
  const field = (n: string) => page.locator(`#debug [name="${n}"]`);
  const press = (text: string) => page.locator('#debug button', { hasText: new RegExp(`^${text}$`) }).click();
  const set = async (n: string, v: number) => {
    await field(n).fill(`${v}`);
    await field(n).press('Tab');
  };
  await page.locator('#debug-open').click();

  await field('seed').fill('42');
  await press('2煮目');
  await g.until('Battle:1-0-');
  let r = (await g.run())!;
  check(r.stew === 2 && r.seed === 42 && r.style === 'guard', '煮とシードと流儀を選んで始める');

  // 数値。キー入力がゲームに渡って装備を使わないことも見る
  for (const [n, v] of [['winHeal', 3], ['repairCost', 1], ['repairBonus', 2], ['rank2', 3], ['rank3', 5], ['rageAfter', 8], ['fights', 4], ['heroHp', 60], ['discardHeal', 0], ['stewHeal', 50]] as const) await set(n, v);
  await set('stew1_hp', 2);
  await set('stew1_atk', 1.5);
  await set('carry0', 3);
  await set('fistAtk', 9);
  await set('flame_atk', 9);
  await set('flame_d', 2);
  await set('spike_thorns', 4);
  r = (await g.run())!;
  check(!r.stats.uses, '入力欄の数字がゲームに渡らない');
  const { tune } = r;
  check(tune.winHeal === 3 && tune.repairCost === 1 && tune.repairBonus === 2 && tune.rank2 === 3 && tune.rank3 === 5 && tune.rageAfter === 8, '数値が今の煮に効く');
  check(tune.stews[1]!.hp === 2 && tune.stews[1]!.atk === 1.5 && tune.gear.flame.atk === 9 && tune.gear.spike.thorns === 4, '倍率と装備の数値が効く');
  check(tune.discardHeal === 0 && tune.stewHeal === 50 && tune.carry[0] === 3 && tune.style.fistAtk === 9, '回復、引き継ぎ、流儀の数値が効く');
  // 日本語フォントのない環境でも、撮った画像で文字を読めるようにする
  const font = readFileSync('node_modules/@fontsource/zen-kaku-gothic-new/files/zen-kaku-gothic-new-japanese-700-normal.woff2').toString('base64');
  await page.addStyleTag({ content: `@font-face { font-family: shot; src: url(data:font/woff2;base64,${font}); } #debug, #debug * { font-family: sans-serif, shot !important; }` });
  await page.evaluate(() => document.fonts.load('14px shot', '数値'));
  await g.shot('tune');
  await page.locator('#debug').evaluate((e) => (e.scrollTop = 0));
  await g.shot('top');
  await page.locator('#debug').evaluate((e) => (e.scrollTop = e.scrollHeight));
  await g.shot('bottom');

  await field('fight').selectOption('3');
  await press('移る');
  await g.until('Battle:3-0-');
  await field('enemy').selectOption('dragon');
  await press('今の敵を替える');
  await page.waitForFunction(() => localStorage.getItem('plain-pot/run')!.includes('"k":"dragon","hp":78'), null, { timeout: 3000 });
  await press('敵を後半の動きにする');
  check((await g.run())!.battle!.enemies[0]!.half, '後半の動きになる');
  await field('gear').selectOption('blaze');
  await press('足す');
  await field('style').selectOption('blood');
  r = (await g.run())!;
  check(r.gear.at(-1)!.k === 'blaze' && r.style === 'blood', '装備が足され、流儀が変わる');
  check(!r.stats.uses, 'デバッグ画面を押しても、下の装備は使われない');
  await set('d0', 0);
  await set('max1', 7);
  await set('hp', 12);
  await set('mat_core', 5);
  await set('thorns', 3);
  await set('weak', 2);
  await field('mix3').check();
  await field('core3').check();
  r = (await g.run())!;
  check(r.gear[0]!.d === 0 && r.gear[1]!.max === 7 && r.heroes[0]!.hp === 12 && r.mats.core === 5, '装備、体力、素材が変わる');
  check(r.heroes[0]!.thorns === 3 && r.heroes[0]!.weak === 2, 'トゲと気弱が変わる');
  check(r.relics.join() === 'mix3,core3', '煮物が付く');
  await field('mix3').uncheck();
  check((await g.run())!.relics.join() === 'core3', '煮物が外れる');
  const gears = r.gear.length;
  await page.locator('#debug button', { hasText: /^消す$/ }).first().click();
  check((await g.run())!.gear.length === gears - 1, '装備が消える');

  await press('勝つ');
  await g.until('Camp:3-');
  await field('enemy').selectOption('slime+slime');
  await press('次の敵を替える');
  check((await g.run())!.path[3]!.join() === 'slime,slime', '次の敵が替わる');
  await field('fight').selectOption('7');
  await press('移る');
  await g.until('Battle:7-');
  await field('enemy').selectOption('dragon');
  await press('今の敵を替える');
  await press('勝つ');
  await g.until('Pot:');
  await g.shot('pot');
  await field('startStyle').selectOption('smith');
  await press('3煮目');
  await g.until('Battle:1-0-');
  r = (await g.run())!;
  check(r.stew === 3 && r.path.length === 4 && r.heroes[0]!.max === 60 && r.style === 'smith', '戦の数と最大体力は次の煮から効く');
  await press('負ける');
  await g.until('Final:');

  const json = await field('json').inputValue();
  check(JSON.parse(json).gear.flame.atk === 9 && JSON.parse(json).style.fistAtk === 9, '変えた値だけが出る');
  await press('値をコピー');
  await page.locator('#debug .message', { hasText: 'コピー' }).waitFor();
  await press('初期値に戻す');
  check((await field('json').inputValue()) === '{}', '初期値に戻る');
  await field('json').fill(json);
  await press('欄の値を使う');
  check((await field('json').inputValue()) === json, 'コピーした値を戻せる');
  await field('json').fill('{');
  await press('欄の値を使う');
  await page.locator('#debug .message', { hasText: '読めない' }).waitFor();
  await press('引き継ぎの画面へ');
  await g.until('Carry:', true);
  await press('流儀を選ぶ画面へ');
  await g.until('Style:', true);
  await press('記録をすべて消す');
  check((await g.progress()).plays > 0, '1回押しただけでは消えない');
  await press('もう一度押すと実行');
  await g.until('Title:');
  check((await g.progress()).plays === 0, '記録が消える');
  await press('閉じる');
  check(!(await page.locator('#debug').isVisible()), '閉じる');
  await g.done();
  return 'デバッグ画面：成功';
}

/** キーボードだけで流儀を選んで始め、1手進める。「最初から」は2回押し */
async function keyboard(): Promise<string> {
  const g = await openGame('key', { viewport: { width: 1280, height: 720 } }, false);
  const key = (k: string) => g.page.keyboard.press(k);
  await key('ArrowUp');
  await g.page.waitForTimeout(100);
  await g.shot('focus');
  await key('Enter');
  await g.until('Style:', true);
  await key('ArrowUp');
  await key('Enter');
  await g.until(`Style:${(await g.progress()).course.offer[1]}`, true);
  await key('ArrowDown');
  await key('Enter');
  await g.until('Battle:1-0-');
  await key('1');
  await g.until('Battle:1-1-');
  await key('Escape');
  await g.until('Title:');
  const before = (await g.run())!.seed;
  await g.tap(1250, 510);
  await g.page.waitForTimeout(200);
  await g.shot('restart');
  check((await g.run())!.seed === before, '1回押しただけでは、最初からにならない');
  await g.tap(1250, 510);
  await g.until('Style:', true);
  check((await g.run()) === null, '途中の煮がなくなる');
  await g.done();
  return 'キーボードと「最初から」：成功';
}

async function portrait(): Promise<string> {
  const page: Page = await open({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true });
  await page.goto(url);
  await page.waitForTimeout(300);
  check(await page.locator('#rotate').isVisible(), '縦向きの案内が出る');
  await page.context().browser()!.close();
  return '縦向きの案内：成功';
}

const all: Record<string, () => Promise<string>> = {
  pc: () => oneHunt('pc', PC, true),
  phone: () => oneHunt('phone', PHONE, false),
  course: () => wholeCourse('course', PHONE),
  debug: debugPanel,
  revive,
  pc_furnace: () => furnace('pc_furnace', PC),
  phone_furnace: () => furnace('phone_furnace', PHONE),
  pc_chips: () => chips('pc_chips', PC),
  phone_chips: () => chips('phone_chips', PHONE),
  extra: () => extra('extra', PC),
  extra_phone: () => extra('extra_phone', PHONE),
  pc_extracamp: () => extraCamp('pc_extracamp', PC),
  phone_extracamp: () => extraCamp('phone_extracamp', PHONE),
  events: () => events('events', PHONE),
  keyboard,
  portrait,
};
const only = process.argv.slice(3);
const queue = Object.entries(all).filter(([k]) => !only.length || only.includes(k));
let failed = false;
async function attempt(name: string, f: () => Promise<string>): Promise<void> {
  try {
    log(await f());
  } catch (e) {
    failed = true;
    log(`${name} ${e}`);
  }
}
// GPUなしの WebGL はCPUを使い切るので、先に1つだけで動かす。残りは長い物から6つずつ
const alone = queue[0]?.[0] === 'pc' ? queue.splice(0, 1) : [];
for (const [name, f] of alone) await attempt(name, f);
await Promise.all(
  Array.from({ length: 6 }, async () => {
    for (let next = queue.shift(); next; next = queue.shift()) {
      await attempt(...next);
    }
  }),
);
await Promise.all(browsers.map((b) => b.close()));
server.close();
process.exitCode = failed ? 1 : 0;
