/**
 * dist を相対パスのまま配信し、実ブラウザで遊ぶ。煮会1回、コースの通し、無限煮会、壺、カスタムゲーム、デバッグ画面を確かめる。
 * 使い方：npm run build && npm run e2e -- [画像の保存先] [検査の名前…]
 * E2E_SHARD=1/4 のように渡すと、4つに分けた1つ目だけを回す
 */
import { mkdirSync, readFileSync } from 'node:fs';
import { availableParallelism } from 'node:os';
import { join } from 'node:path';
import type { BrowserContextOptions, Page } from 'playwright';
import { startBattle } from '../src/core/battle.ts';
import { PRESET_IDS, PRESETS } from '../src/core/data/presets.ts';
import { REFORGE, type GearId } from '../src/core/data/gear.ts';
import type { RelicId } from '../src/core/data/relics.ts';
import { DEFAULT_TUNE, type Tune } from '../src/core/data/tune.ts';
import { emptyCourse, emptyProgress, recordOf, type Progress } from '../src/core/progress.ts';
import { newRun } from '../src/core/run.ts';
import { maxHp, slotsOf } from '../src/core/style.ts';
import { MAT_IDS, type MatId, type Run } from '../src/core/types.ts';
import { potMats } from '../src/core/cauldron.ts';
import { EXTRA_LANGS, LANGS, type Lang } from '../src/i18n/langs.ts';
import { closeAll, launch, seed, tileAt, waitScreen, won, type Saved } from './play.ts';
import { serveDist } from './serve.ts';

const out = process.argv[2] ?? 'dist-e2e';
mkdirSync(out, { recursive: true });

const { url, close } = await serveDist();

const check = (ok: unknown, what: string) => {
  if (!ok) throw new Error(`失敗：${what}`);
};
/** CIの機械は遅いので、長く待つ */
const SLOW = process.env.CI ? 3 : 1;
const started = Date.now();
/** 撮った画面にあった、指針より低い押せる場所。名前から番号を除き、高さの最小を持つ */
const low = new Map<string, number>();
const TOUCH_MIN = 130;
/** 撮った画面で、はみ出したり重なったりしていた文字 */
const spilt = new Map<string, string>();
const log = (s: string) => console.log(`${((Date.now() - started) / 1000).toFixed(1)}秒 ${s}`);

const CARD_X = (i: number) => 156 + i * 264;
const CARD_Y = 891;
/** 演出を早送りする時に押す、何もない所 */
const BLANK = [1400, 740] as const;
const SCORE: Record<GearId, number> = {
  blaze: 15, flint: 14, bone: 13, blood: 12, flame: 11, leather: 10, sword: 9, wand: 8, cinder: 7,
  pray: 6, spike: 5, needle: 4, tusk: 3, tonic: 2, shield: 1, fist: 0, keepJar: 0, oddJar: 0,
};

const PC: BrowserContextOptions = { viewport: { width: 1920, height: 1080 } };
/** WebGL で描く検査用。GPUなしでは遅いので、小さくする */
const SMALL: BrowserContextOptions = { viewport: { width: 960, height: 540 } };
const PHONE: BrowserContextOptions = { viewport: { width: 844, height: 390 }, deviceScaleFactor: 2, hasTouch: true, isMobile: true };

/** 検査の名前に _en や _pt_br が付けば、その言語で遊ぶ */
const langOf = (name: string): Lang => LANGS.find((lang) => new RegExp(`_${lang}(_|$)`).test(name)) ?? 'ja';

interface Start extends Omit<Saved, 'settings'> {
  /** null なら、まだ選んでいない */
  lang?: Lang | null;
}

/** ページを開き、画面の座標で押す道具をまとめる */
async function openGame(name: string, options: BrowserContextOptions, webgl: boolean, query = '', saved: Start = {}) {
  const lang = saved.lang === undefined ? langOf(name) : saved.lang;
  const page = await launch(options, webgl);
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(String(e)));
  page.on('console', (m) => m.type() === 'error' && errors.push(m.text()));
  page.on('requestfailed', (r) => errors.push(`読み込み失敗 ${r.url()}`));
  await seed(page, { ...saved, settings: lang ? { lang } : undefined });
  // GPUなしでは、描くだけでCPUを使い切る。演出を撮らない検査では、3回に1回だけ描く。時間の進み方は変わらない
  if (!name.includes('feel'))
    await page.addInitScript(() => {
      const next = window.requestAnimationFrame.bind(window);
      window.requestAnimationFrame = (f) => next(() => next(() => next(f)));
    });
  // 毎回同じ狩りになるように、乱数を固定する
  await page.addInitScript(() => {
    let s = 7;
    Math.random = () => (s = (s * 48271) % 2147483647) / 2147483647;
  });

  const read = (key: string) => page.evaluate((k) => JSON.parse(localStorage.getItem(k) ?? 'null'), key);
  let b = { x: 0, y: 0, width: 0, height: 0 };
  let first = true;
  const g = {
    page,
    run: async () => ((await read('plain-pot/run'))?.run ?? null) as Run | null,
    progress: async () => (await read('plain-pot/progress')) as Progress,
    tap: async (x: number, y: number) => {
      const [px, py] = [b.x + (x / 1920) * b.width, b.y + (y / 1080) * b.height];
      await (options.hasTouch ? page.touchscreen.tap(px, py) : page.mouse.click(px, py));
    },
    /** 部品の名前で押す。選ぶだけの所も、押せなければ失敗にする */
    press: async (...ids: string[]) => {
      for (const id of ids) {
        const at = await tileAt(page, id, 5000 * SLOW).catch(async () => {
          await g.shot('failed');
          throw new Error(`失敗：${name} に、押せる ${id} がない（今は ${await g.screen()}）`);
        });
        await g.tap(...at);
        // 押した後の描き直しは、次のフレームまでに終わる
        await page.evaluate(() => new Promise((done) => requestAnimationFrame(() => requestAnimationFrame(done))));
      }
    },
    hover: (x: number, y: number) => page.mouse.move(b.x + (x / 1920) * b.width, b.y + (y / 1080) * b.height),
    shot: async (what: string) => {
      const tiles: Record<string, [number, number, number]> = await page.evaluate(() => JSON.parse(document.querySelector('canvas')?.dataset.tiles ?? '{}'));
      for (const [id, [, , h]] of Object.entries(tiles)) {
        const kind = id.replace(/\d+$/, '');
        if (h < TOUCH_MIN) low.set(kind, Math.min(h, low.get(kind) ?? h));
      }
      // 演出の途中は、文字が動いているので調べない
      const found = await page.evaluate(() => {
        const canvas = document.querySelector<HTMLCanvasElement & { spills?: () => string[] }>('canvas');
        return canvas?.dataset.screen?.endsWith('busy') ? [] : (canvas?.spills?.() ?? []);
      });
      for (const s of found) if (!spilt.has(s)) spilt.set(s, `${name}_${what}`);
      await page.screenshot({ path: join(out, `${name}_${what}.png`) });
    },
    screen: () => page.evaluate(() => document.querySelector('canvas')?.dataset.screen ?? ''),
    /** 画面がその状態になり、押せるようになるまで待つ。exact なら完全に同じになるまで */
    until: async (want: string, exact = false) => {
      // GPUなしの WebGL は遅い
      await waitScreen(page, want, (webgl ? 25000 : 8000) * SLOW, exact).catch(async () => {
        await g.shot('failed');
        throw new Error(`失敗：${name} が ${want} にならない（今は ${await g.screen()}）`);
      });
    },
    load: async () => {
      await page.goto(url + query);
      await g.until(first && lang === null ? 'Language:' : 'Title:');
      // 測るのは遅いので、読み込みごとに1回だけ
      b = (await page.locator('canvas').boundingBox())!;
      first = false;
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

/** 一番強い装備を選び、「行動する」で使う。次に押せるようになるまで待つ。煮会が終わったら null */
async function strike(g: Game, r: Run, pick?: GearId): Promise<Run | null> {
  const ready = r.gear.filter((x) => x.d > 0 && !x.inside).sort((a, b) => SCORE[b.k] - SCORE[a.k]);
  const best = ready.find((x) => x.k === pick) ?? ready[0];
  await g.press(best ? `gear${best.id}` : 'fist');
  check((await g.run())!.stats.uses === r.stats.uses, '装備を押しただけでは使わない');
  if (pick) await g.shot('3_plan');
  await g.press('act');
  if (pick) {
    await g.page.waitForTimeout(300);
    await g.shot('3_playing');
  } else await g.tap(...BLANK);
  const next = await g.run();
  check(!next || next.stats.uses === r.stats.uses + 1, '装備を1回だけ使う');
  if (next) await g.until(next.phase === 'battle' ? `Battle:${next.fight}-${next.stats.uses}-` : next.phase === 'camp' ? `Camp:${next.fight}-` : 'Pot:');
  return next;
}

/** タイトルから初期煮物を選んで、煮会1を始める */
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
  check((await g.run())!.style === offer[0], '選んだ初期煮物で始まる');
}

/** 煮会を最後の戦まで遊ぶ。first なら、途中の撮影と読み直しもする */
async function hunt(g: Game, name: string, first: boolean): Promise<void> {
  const { tap, shot, until } = g;
  let reloaded = !first;
  let shotCamp = !first;
  let seen = '';
  for (;;) {
    const r = await g.run();
    if (!r || r.phase === 'pot') return;
    const at = `${r.stew}回目の煮会 ${r.fight}戦目 ${r.phase}`;
    if (at !== seen) log(`${name} ${(seen = at)} 体力${r.heroes[0]!.hp} ${r.stats.uses}手`);
    if (r.phase === 'battle') {
      const opening = first && !r.stats.uses;
      // 最初の1手だけ盾を使い、気弱の表示も確かめる
      const next = await strike(g, r, opening ? 'shield' : undefined);
      if (!next) return;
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
    const put = (...ks: MatId[]) => g.press(...ks.map((k) => `mat_${k}`));
    const pair = ([['fang', 'core'], ['fang', 'hide'], ['hide', 'core']] as const).find(([a, b]) => r.mats[a] && r.mats[b]);
    const damaged = r.gear.findIndex((x) => x.d < x.max && ((x.k === 'sword' && r.mats.fang > 1) || (x.k === 'shield' && r.mats.hide > 1)));
    const forge = r.gear.flatMap((x, i) => MAT_IDS.filter((m) => r.mats[m] > 1 && REFORGE[x.k]?.[m]).map((m) => ({ i, m }))).at(0);
    if (damaged >= 0 && !r.stats.repair) {
      const k = r.gear[damaged]!.k === 'sword' ? 'fang' : 'hide';
      await put(k, k);
      if (first) await shot('7_repair');
      await g.press(`gear${damaged}`, 'repair');
      await until(`Camp:${r.fight}-${done + 1}-`);
    } else if (forge && !r.stats.reforge) {
      await put(forge.m, forge.m);
      await g.press(`gear${forge.i}`);
      await until(`${base}${forge.m}+${forge.m}@${forge.i}/${r.gear.length}`, true);
      if (first) await shot('7_reforge');
      await g.press('reforge');
      await until(`Camp:${r.fight}-${done + 1}-`);
    } else if (pair && r.stats.craft < 4) {
      await put(...pair);
      const full = r.gear.length >= slotsOf(r.tune, r.style);
      if (first) await shot(full ? '9_swap' : '8_craft');
      const worst = r.gear.reduce((w, x, i) => (x.d < r.gear[w]!.d ? i : w), 0);
      await g.press(...(full ? [`gear${worst}`, 'craft'] : ['craft']));
      await until(`Camp:${r.fight}-${done}-${r.stats.craft + 1}-`);
    } else {
      await g.press('leave');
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
    if (have[k] > 1) {
      await g.press(`minus_${k}`);
      await g.shot(`${shot}_waste`);
      await g.press(`plus_${k}`);
    }
    await g.tap(x + 100, 456);
    await g.until(mark(0), true);
  }
  await g.tap(960, 952);
  await g.until('Result:');
  check((await g.run()) === null, '煮込むと、途中経過がなくなる');
}

/** 設定の中の、遊び方と合成の図 */
async function menu(name: string, options: BrowserContextOptions, webgl: boolean): Promise<string> {
  const g = await openGame(name, options, webgl);
  await g.press('settings');
  await g.until('Settings:', true);
  await g.shot('1_settings');
  await g.press('howto');
  await g.until('Settings:?', true);
  await g.shot('1_title_help');
  await g.tap(960, 1060);
  await g.until('Settings:', true);
  await g.press('manual');
  const manual = g.page.locator('#manual');
  const main = g.page.frameLocator('#manual iframe').locator(`main#${langOf(name) === 'ja' ? 'ja' : 'en'}`);
  await main.waitFor();
  const shown = await main.locator('img').evaluateAll(async (all) => {
    for (const img of all as HTMLImageElement[]) {
      img.loading = 'eager';
      await img.decode();
    }
    return all.length;
  });
  check(shown === 7, '絵の説明書の画像が全部読める');
  await g.page.screenshot({ path: join(out, `${name}_1_manual.png`) });
  await manual.locator('button').click();
  check(!(await manual.count()), '絵の説明書を閉じられる');
  await g.press('manual');
  await main.waitFor();
  await g.page.keyboard.press('Escape');
  check(!(await manual.count()), 'Escape でも閉じられる');
  await g.until('Settings:', true);
  await g.press('chart');
  await g.until('Settings:?', true);
  await g.shot('1_chart');
  await g.press('chart_reforge');
  await g.shot('1_chart_reforge');
  await g.press('chart_extraPage');
  await g.shot('1_chart_extra');
  await g.tap(960, 1070);
  await g.until('Settings:', true);
  await g.press('back');
  await g.until('Title:', true);
  await g.done();
  return `${name}：設定、遊び方、合成の図：成功`;
}

/** 読み直しを挟んで煮会を1回。続けて煮物を外す。WebGL は遅いので弱い敵と2戦、もう一方は初期値の7戦で遊ぶ */
async function oneHunt(name: string, options: BrowserContextOptions, webgl: boolean): Promise<string> {
  const g = await openGame(name, options, webgl, webgl ? '?debug=1' : '', webgl ? { tune: { ...DEFAULT_TUNE, fights: 2, stews: DEFAULT_TUNE.stews.map(() => ({ hp: 0.5, atk: 0.5 })) } } : {});
  if (!webgl) check(!(await g.page.locator('#debug-open').count()), 'ふだんはデバッグのボタンが出ない');
  await g.shot('1_title');
  await begin(g, true);
  await g.shot('2_battle');
  await hunt(g, name, true);
  if ((await g.run())?.phase === 'pot') await brew(g, '11_pot');
  const p = await g.progress();
  check(p.plays === 1 && p.course.stews.length === 1, '煮が1回だけ記録される');
  // 読み直しても、見た説明は残る。弱い敵では、受ける分がなくて出ない説明もある
  check(['choose', 'wear'].every((k) => (p.tips as string[]).includes(k)) && new Set(p.tips).size === p.tips.length, `初回の説明が1回ずつ出る（${p.tips.join()}）`);
  await g.until('Result:');
  await g.shot('11_result');
  const id = p.course.owned[0];
  if (webgl) check(id, '大釜で煮物ができる');
  if (id) {
    await g.tap(1560, 920);
    await g.until(`Relics:${p.course.style}+${id}`);
    await g.shot('12_relics');
    await g.press(id);
    await g.until(`Relics:${p.course.style}`, true);
    check((await g.progress()).course.equipped.length === 0, '煮物を外したことが保存される');
  }
  await g.done();
  return `${name}：煮会1回（${p.wins ? '勝ち' : '負け'}、${id ?? '煮物なし'}）成功`;
}

/** 短く、敵を弱くした設定で、煮会3つに勝って成績まで進む */
async function wholeCourse(name: string, options: BrowserContextOptions): Promise<string> {
  const tune: Tune = { ...DEFAULT_TUNE, fights: 3, stews: DEFAULT_TUNE.stews.map(() => ({ hp: 0.6, atk: 0.5 })) };
  const g = await openGame(name, options, false, '?debug=1', { tune });
  await g.page.locator('#debug-open').waitFor();
  await begin(g);
  const offer = (await g.progress()).course.offer;
  for (let stew = 1; stew <= 3; stew++) {
    await g.until('Battle:1-0-');
    const r = (await g.run())!;
    check(r.stew === stew && r.style === offer[0], `${stew}回目の煮会が同じ初期煮物で始まる`);
    await g.press('log', 'logClose');
    await hunt(g, name, false);
    await brew(g, `pot_${stew}`);
    check((await g.progress()).wins === stew, `${stew}回目の煮会に勝つ`);
    await g.shot(`result_${stew}`);
    if (stew === 3) break;
    await g.tap(960, 920);
    await g.until('Carry:', true);
    if (stew === 1) {
      // 煮会と煮会の間で閉じても、引き継ぎの画面から始められる
      await g.load();
      await g.shot('between');
      await g.tap(670, 510);
      await g.until('Carry:', true);
    }
    const chest = (await g.progress()).course.chest;
    const picks = chest.slice(-stew);
    for (const [n, x] of picks.entries()) {
      await g.press(`gear${chest.indexOf(x)}`);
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
  await g.press('stew1', 'logNext');
  await g.shot('log_stew1');
  await g.press('logNextStew', 'logPrevStew', 'logNextStew', 'logNext', 'logPrev', 'logClose', 'log');
  await g.shot('log_all');
  await g.press('logClose');
  await g.tap(1560, 930);
  await g.page.waitForTimeout(200);
  check(!(await g.progress()).course.ended, '1回押しただけでは終わらない');
  await g.tap(1560, 930);
  await g.until('Final:', true);
  await g.shot('final');
  const p = await g.progress();
  check(p.course.ended, '2回押すと終える');
  check(p.course.stews.length === 3 && p.codex.length > 0, '煮会3つの記録と図鑑が残る');
  await g.tap(1560, 930);
  await g.until('Relics:');
  const [series, rank] = [p.codex[0]!.slice(0, -1), Number(p.codex[0]!.slice(-1))];
  const at = [262 + ['fang', 'hide', 'core', 'mix'].indexOf(series) * 465 + 106, 372 + (rank - 1) * 246] as const;
  await (options.hasTouch ? g.tap(...at) : g.hover(...at));
  await g.page.waitForTimeout(200);
  await g.shot('codex');
  await g.press('back');
  await g.until('Final:');
  await g.tap(960, 930);
  await g.until('Style:', true);
  const after = await g.progress();
  check(!after.course.owned.length && !after.course.style && after.course.offer.length === 3, '新しいコースは、初期煮物を選ぶ所から');
  check(JSON.stringify(after.codex) === JSON.stringify(p.codex), '図鑑は残る');
  // 初期煮物を選ぶまでは、前のコースのログを設定から読める。読み込み直しても残る
  await g.load();
  await g.press('settings', 'log');
  await g.shot('log_settings');
  await g.press('logClose');
  await g.done();
  return `${name}：コースの通し（3勝、図鑑${p.codex.length}）成功`;
}

/** 途中の煮会を作る */
function making(relics: RelicId[], stew: number, f: (r: Run) => void): Start {
  const run = newRun(5, relics, DEFAULT_TUNE, stew);
  f(run);
  const stews = Array.from({ length: stew - 1 }, () => won('fang1'));
  return { run, progress: { ...emptyProgress(), codex: [...relics], course: { ...emptyCourse(), stews, owned: [...relics], equipped: [...relics] } } };
}

/** 賢者の石：1回だけ起き上がり、2回目は負ける。煮会3なので、そのまま成績へ */
async function revive(name: string): Promise<string> {
  const g = await openGame(name, PC, false, '', making(['mix3', 'fang1'], 3, (r) => {
    startBattle(r, ['dragon']);
    r.heroes[0]!.hp = 1;
  }));
  await g.tap(670, 510);
  await g.until('Battle:2-0-');
  await g.press('using');
  await g.until('Battle:2-0-0?', true);
  await g.shot('using');
  await g.tap(960, 1000);
  await g.until('Battle:2-0-0', true);
  await g.press('fist', 'act');
  await g.page.waitForTimeout(900);
  await g.shot('up');
  await g.until('Battle:2-1-');
  const r = (await g.run())!;
  check(r.heroes[0]!.hp === 22 && r.revived, '体力半分で起き上がる');
  for (let i = 0; (await g.run()) && i < 12; i++) {
    await strike(g, (await g.run())!);
  }
  await g.until('Final:');
  await g.shot('lost');
  const p = await g.progress();
  check(p.course.stews.length === 3 && !p.course.stews[2]!.win && !p.course.stews[2]!.relic, '煮会3に負けたら、煮物は出ない');
  await g.done();
  return '賢者の石と、煮会3の負け：成功';
}

/** とどめの演出の途中で設定を開いて戻ると、終わった戦闘ではなく、次の画面になる */
async function settingsAfterWin(): Promise<string> {
  const g = await openGame('settings', PC, false, '', making([], 1, (r) => {
    startBattle(r, ['slime']);
    r.fight = 1;
    r.battle!.enemies[0]!.hp = 1;
  }));
  await g.tap(670, 510);
  await g.until('Battle:1-0-');
  await g.press('fist', 'act', 'settings');
  await g.until('Settings:');
  await g.press('back');
  await g.until('Camp:');
  await g.done();

  // 演出のどの時点で開いても、消えた画面の物に触らない
  const b = await openGame('settings_mid', PC, false, '', making([], 1, (r) => {
    startBattle(r, ['turtle', 'turtle']);
    r.fight = 1;
    r.heroes[0]!.hp = r.heroes[0]!.max = 300;
    for (const e of r.battle!.enemies) e.hp = e.max = 200;
  }));
  await b.press('resume');
  let uses = 0;
  for (const ms of [0, 60, 120, 180, 240, 330, 420, 520, 640]) {
    await b.until(`Battle:1-${uses++}-`);
    await b.press('fist', 'act');
    await b.page.waitForTimeout(ms);
    await b.press('settings');
    await b.until('Settings:');
    await b.press('back');
  }
  await b.done();
  return '勝った直後と、演出の途中の設定：成功';
}

/** 演出の途中を、続けて撮る。n は約0.05秒ごとの回数で、3回に1枚を残す */
async function film(g: Game, what: string, n: number): Promise<void> {
  for (let i = 0; i < n; i++) {
    if (i % 3 === 1) await g.shot(`${what}${String(i).padStart(2, '0')}`);
    else await g.page.waitForTimeout(40);
  }
}

/** 画面が残した、鳴らしている曲と、鳴らした音 */
const sounded = (g: Game, k: 'bgm' | 'sfx') => g.page.evaluate((x) => document.querySelector('canvas')!.dataset[x] ?? '', k);
const heard = async (g: Game, key: string) => (await sounded(g, 'sfx')).split(' ').filter((x) => x === key).length;
const waitBgm = async (g: Game, name: string, want: string): Promise<void> => {
  await g.page.waitForFunction((w) => (document.querySelector('canvas')!.dataset.bgm ?? '') === w, want, { timeout: 8000 * SLOW }).catch(async () => {
    throw new Error(`失敗：${name} の曲が「${want}」にならない（今は「${await sounded(g, 'bgm')}」）`);
  });
};

/** 音量と揺れの設定、曲の切り替え、壊れる、小釜、大釜の演出。連打しても、行動は1回だけ */
async function feel(name: string, options: BrowserContextOptions): Promise<string> {
  const g = await openGame(name, options, false, '', making(['fang1'], 2, (r) => {
    r.phase = 'camp';
    r.mats = { fang: 4, hide: 2, core: 2 };
    r.gear[0]!.d = 1;
    r.gear.pop();
  }));
  const count = (key: string) => heard(g, key);
  const bgm = (want: string) => waitBgm(g, name, want);
  const saved = () => g.page.evaluate(() => localStorage.getItem('plain-pot/settings'));
  check(!(await sounded(g, 'bgm')), '画面を押すまで、曲は始まらない');
  await g.press('settings');
  await bgm('bgm_hunt');
  await g.press('sfx_up', 'bgm_down', 'bgm_down', 'bgm_down', 'shake');
  await bgm('');
  await g.shot('settings');
  check((await saved()) === '{"sfx":3,"bgm":0,"shake":false,"lang":"ja"}', `設定が保存される（今は ${await saved()}）`);
  await g.load();
  await g.press('settings', 'bgm_up', 'shake');
  check((await saved()) === '{"sfx":3,"bgm":1,"shake":true,"lang":"ja"}', '読み直しても、設定が残る');
  await bgm('bgm_hunt');
  await g.press('back', 'resume');

  // 作成。演出の間に何度押しても、1つだけできる
  await g.until('Camp:1-0-0-', true);
  const mats = (await g.run())!.mats;
  await g.press('mat_fang', 'mat_hide', 'craft');
  await film(g, 'craft', 16);
  await g.until('Camp:1-0-1-', true);
  const made = (await g.run())!;
  check(made.gear.length === 4 && made.mats.fang === mats.fang - 1 && (await count('sfx_craft')) === 1, '作成は1回だけ');
  await g.press('mat_fang', 'mat_fang', 'gear0', 'repair');
  await film(g, 'repair', 5);
  await g.until('Camp:1-1-1-', true);
  await g.press('mat_core', 'mat_core', 'gear0', 'reforge');
  for (let i = 0; i < 4; i++) await g.tap(960, 400);
  await g.until('Camp:1-2-1-', true);
  const r = (await g.run())!;
  check(r.stats.reforge === 1 && r.mats.core === 0 && (await count('sfx_reforge')) === 1, '早送りしても、合成は1回だけ');
  await bgm('bgm_hunt');
  await g.done();

  // 最後の戦。壊れる装備で勝ち、大釜へ
  const b = await openGame(`${name}_boss`, options, false, '', making(['fang1'], 2, (run) => {
    startBattle(run, ['dragon']);
    run.fight = run.path.length;
    run.mats = { fang: 5, hide: 1, core: 1 };
    run.gear[0]!.d = 1;
    run.heroes[0]!.hp = run.heroes[0]!.max;
  }));
  const song = (want: string) => waitBgm(b, name, want);
  const start = (await b.run())!;
  await b.press('resume');
  await song('bgm_boss');
  await b.press(`gear${start.gear[0]!.id}`, 'act');
  await film(b, 'break', 22);
  await b.until(`Battle:${start.fight}-1-`);
  // とどめの前に読み直す
  await b.page.evaluate(() => {
    const s = JSON.parse(localStorage.getItem('plain-pot/run')!);
    s.run.battle.enemies[0].hp = 1;
    localStorage.setItem('plain-pot/run', JSON.stringify(s));
  });
  await b.load();
  await b.press('resume', 'fist', 'act');
  await b.until('Pot:');
  await song('');
  await b.press('brew');
  await film(b, 'brew', 26);
  await b.until('Result:');
  check((await b.progress()).course.stews.length === 2, '煮会が1回だけ記録される');
  for (const k of ['sfx_win', 'sfx_brew', 'sfx_relic']) check((await heard(b, k)) === 1, `${k} が1回だけ鳴る（${await sounded(b, 'sfx')}）`);
  const sung = () => heard(b, 'sfx_title');
  await song('bgm_hunt');
  check((await sung()) === 1, '称号の音が1回だけ鳴る');
  await b.press('settings', 'back');
  await b.until('Result:');
  check((await sung()) === 1, '設定から戻っても、称号の音は鳴り直さない');
  await b.done();
  return `${name}：音、設定、演出：成功`;
}

/** 心臓炉：素材1つで鍛錬、合成。同じ素材の2つ目も入るが、使うのは1つ。装備の編集と回復も見る */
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
  await g.press('mat_fang');
  await g.until('Camp:1-0-0-fang', true);
  await g.shot('one');
  await g.press('mat_fang');
  await g.until('Camp:1-0-0-fang+fang', true);
  await g.press('gear0');
  await g.shot('same');
  await g.press('slot1');
  await g.until('Camp:1-0-0-fang', true);
  await g.press('mat_hide');
  await g.until('Camp:1-0-0-fang+hide', true);
  await g.press('gear1');
  await g.shot('swap');
  await g.press('slot1', 'gear0');
  await g.until('Camp:1-0-0-fang@0/6', true);
  await g.shot('repair');
  await g.press('repair');
  await g.until('Camp:1-1-0-', true);
  check((await g.run())!.mats.fang === 2, '素材1つで鍛錬できる');

  await g.press('mat_fang', 'gear2');
  await g.until('Camp:1-1-0-fang@2/6', true);
  await g.shot('forge');
  await g.press('reforge');
  await g.until('Camp:1-2-0-', true);
  const forged = (await g.run())!;
  check(forged.gear[2]!.k === 'tusk' && forged.mats.fang === 1, '素材1つで合成する');

  await g.press('gear1');
  await g.until('Camp:1-2-0-@1/6', true);
  await g.shot('plans');
  await g.press('tidy');
  await g.shot('edit');
  await g.press('right');
  await g.until('Camp:1-2-0-@2/6', true);
  await g.press('left');
  await g.until('Camp:1-2-0-@1/6', true);
  await g.press('discard');
  check((await g.run())!.gear.length === 6, '1回押しただけでは捨てない');
  await g.shot('sure');
  const before = (await g.run())!;
  await g.press('discard');
  await g.until('Camp:1-2-0-', true);
  const after = (await g.run())!;
  check(after.gear.length === 5, '2回押すと捨てる');
  check(after.heroes[0]!.hp === before.heroes[0]!.hp + before.gear[1]!.d + 1, '残りの耐久+1だけ回復する');
  await g.press('help');
  await g.until('Camp:1-2-0-?', true);
  await g.shot('help');
  await g.tap(960, 1060);
  await g.until('Camp:1-2-0-', true);

  await g.press('leave');
  await g.until('Battle:2-0-');
  await g.press('help');
  await g.until('Battle:2-0-0?', true);
  await g.shot('battle_help');
  await g.done();
  return `${name}：心臓炉、合成、装備の編集：成功`;
}

/** 守り、気弱、トゲ、初期煮物、敵の予告は、乗せるか押すと説明が出る */
async function chips(name: string, options: BrowserContextOptions): Promise<string> {
  const g = await openGame(name, options, false, '', making([], 1, (r) => {
    startBattle(r, ['wolf', 'turtle']);
    r.style = 'guard';
    r.brew = { atk: 2, block: 2 };
    // 長い耐久の印
    Object.assign(r.gear[0]!, { d: 14, max: 15 });
    Object.assign(r.gear[1]!, { d: 19, max: 20 });
    Object.assign(r.gear[2]!, { d: 1, max: 7 });
    Object.assign(r.heroes[0]!, { block: 0, thorns: 2, weak: 3 });
    Object.assign(r.battle!.enemies[0]!, { weak: 4, guard: 0 });
    Object.assign(r.battle!.enemies[1]!, { weak: 3, guard: 6, step: 1 });
  }));
  await g.tap(670, 510);
  await g.until('Battle:2-0-');
  const tips: [string, number, number][] = [
    ['tip', 791, 362],
    ['tip_thorns', 1130, 680],
    ['tip_weak', 1330, 680],
    ['tip_style', 670, 680],
    ['tip_brew', 750, 680],
    ['tip_bite', 950, 200],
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
  // 説明を読むために押しても、狙う敵は変わらない
  check((await g.screen()) === 'Battle:2-0-0', `狙う敵（今は ${await g.screen()}）`);
  if (!options.hasTouch) {
    await g.hover(CARD_X(2), CARD_Y);
    await g.page.waitForTimeout(200);
    await g.shot('tip_card');
  }
  await g.done();
  return `${name}：印と予告の説明：成功`;
}

/** 無限煮会を遊びやすくする数値：敵は弱いまま、1煮会3戦、出来事が出やすい */
const EASY_EXTRA: Tune = {
  ...DEFAULT_TUNE,
  stews: DEFAULT_TUNE.stews.map(() => ({ hp: 0.6, atk: 0.5 })),
  extra: { ...DEFAULT_TUNE.extra, fights: 4, hpGrow: 100, atkGrow: 100, eventChance: 60 },
};

/** 煮会3つに勝ったコース。煮物は重ねてある */
function cleared(): Progress {
  const chest = (['leather', 'tusk', 'bone', 'flame', 'tonic'] as const).map((k, i) => ({ id: i + 1, k, d: 1, max: 4, up: 1, lv: i % 3 }));
  const owned: RelicId[] = ['fang1', 'hide1', 'mix3'];
  return {
    ...emptyProgress(),
    codex: [...owned],
    plays: 3,
    wins: 3,
    best: 3,
    course: { ...emptyCourse(), stews: [won('fang1'), won('hide1'), won('mix3')], owned, equipped: [...owned, 'fang1'], counts: { fang1: 2, hide1: 1, mix3: 1 }, style: 'guard', offer: ['guard'], chest },
  };
}

/** 無限煮会の戦、行き先、出来事を、煮会が終わるまで進む */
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
      await g.press(`road${i}`);
      await g.until('event' in r.road[i]! ? `Road:event-${r.fight + 1}` : `Battle:${r.fight + 1}-`);
    } else if (r.phase === 'event') {
      await once(`event_${r.event}`);
      await g.press({ peddler: 'option_pass', spring: 'option_drink', forge: 'option_pass', oddPot: 'option_taste' }[r.event!]);
      await g.until(`Camp:${r.fight}-`);
      log(`${name} 出来事 ${r.event}`);
    } else if (r.phase === 'camp') {
      await once('camp');
      await g.press('leave');
      await g.until(r.road.length ? `Road:road-${r.fight}` : `Battle:${r.fight + 1}-`);
    } else {
      await once(r.battle!.enemies.length > 2 ? 'battle3' : 'battle');
      if (!(await strike(g, r))) return;
    }
  }
}

/** 煮会3つに勝った所から無限煮会へ進み、煮会4に勝って、次の煮会を始める */
async function extra(name: string, options: BrowserContextOptions): Promise<string> {
  const g = await openGame(name, options, false, '?debug=1', { progress: cleared(), tune: EASY_EXTRA });
  await g.shot('title');
  await g.tap(670, 510);
  await g.until('Final:choose', true);
  await g.tap(960, 930);
  await g.until('Carry:', true);
  await g.shot('carry');
  // 初めて無限煮会へ入る時だけ、説明を読む
  await g.press('go');
  await g.until('Carry:?', true);
  await g.shot('guide');
  await g.press('extra_go');
  await g.until('Road:');
  let r = (await g.run())!;
  check(r.stew === 4 && r.gear.length === 5 && r.gear.every((x) => x.d === x.max), '装備を全部持って、全回復して始まる');
  check(r.relics.filter((x) => x === 'fang1').length === 2, '煮物は重ねた数だけ働く');
  await roam(g, name);
  await brew(g, 'pot');
  await g.shot('result');
  await g.press('final', 'stew4', 'logNext');
  await g.shot('log');
  await g.press('logNext');
  await g.shot('log2');
  await g.press('logNext');
  await g.shot('log3');
  await g.press('logClose');
  check((await g.progress()).best === 4, '最高記録が残る');
  await g.until('Final:choose', true);
  await g.shot('choose');
  await g.tap(960, 930);
  await g.until('Carry:', true);
  await g.tap(960, 560);
  await g.until('Road:');
  r = (await g.run())!;
  check(r.stew === 5 && r.path.at(-1)!.length === 2, '煮会5はボスに取り巻きが付く');
  await g.load();
  check(JSON.stringify(await g.run()) === JSON.stringify(r), '行き先の画面で閉じても、同じ行き先');
  await g.shot('title_resume');
  await g.done();
  return `${name}：無限煮会の通し：成功`;
}

/** 無限煮会の小釜：変わり種、強化鍛錬、入れ替え、合成の図、敵3体と強敵、敗北 */
const campState = (): Start =>
  making(['fang1', 'fang1', 'core3', 'core3', 'mix2'], 4, (r) => {
    r.phase = 'camp';
    r.mats = { fang: 2, hide: 3, core: 3 };
    r.fine = { fang: { sharp: 1 }, hide: { heal: 1, hard: 2 }, core: {} };
    r.loot = ['hide', 'core', 'fang'];
    r.lootFine = [{ mat: 'fang', trait: 'sharp' }];
    r.gear = (['sword', 'shield', 'wand', 'cinder', 'needle', 'tonic'] as const).map((k, i) => ({ id: i + 1, k, d: i < 3 ? 1 : i === 4 ? 2 : 3, max: 3, up: 0, lv: i === 0 ? 2 : 0 }));
    r.nextId = r.gear.length;
    r.road = [{ foes: [{ k: 'boar', strong: true }, { k: 'slime' }, { k: 'wolf' }] }, { event: 'oddPot' }];
    r.fight = 1;
    r.path = [['slime'], [], [], ['dragon']];
    r.battle = null;
  });
async function extraCamp(name: string, options: BrowserContextOptions): Promise<string> {
  const g = await openGame(name, options, false, '', campState());
  await g.tap(670, 510);
  await g.until('Camp:1-0-0-', true);
  await g.shot('camp');
  if (!options.hasTouch) {
    await g.hover(CARD_X(0), CARD_Y);
    await g.page.waitForTimeout(200);
    await g.shot('tip_lv');
    await g.hover(100, 300);
  }
  // 鋭い牙1つで鍛錬（心臓の丸煮があるので1つで済む）。変わり種があると、選ぶ画面が出る
  await g.press('mat_fang');
  await g.until('Camp:1-0-0-?', true);
  await g.shot('matpick');
  await g.press('pick_sharp');
  await g.until('Camp:1-0-0-fang*sharp', true);
  await g.shot('can');
  await g.press('gear0');
  await g.shot('repair');
  await g.press('repair');
  await g.until('Camp:1-1-0-', true);
  let r = (await g.run())!;
  check(r.gear[0]!.plus?.atk === 3 && r.gear[0]!.lv >= 3 && !r.fine.fang.sharp, '変わり種で補正が付き、Lvが上がる');
  await g.shot('repaired');
  // 違う素材2つ。枠がいっぱいなので、強化鍛錬か入れ替えるかを選ぶ
  await g.press('mat_hide', 'pick_plain', 'mat_core');
  await g.until('Camp:1-1-0-hide+core', true);
  await g.shot('two');
  await g.press('gear1');
  await g.until('Camp:1-1-0-hide+core@1/6', true);
  await g.shot('choice');
  await g.press('mix');
  await g.until('Camp:1-2-0-', true);
  r = (await g.run())!;
  check(r.gear[1]!.plus?.heal === 2 && r.gear.length === 6, '強化鍛錬で盾に回復が付く');
  // 減っていない装備は強化鍛錬できないが、入れ替えはできる
  await g.press('mat_fang', 'mat_hide', 'pick_hard', 'gear3');
  await g.until('Camp:1-2-0-fang+hide*hard@3/6', true);
  await g.shot('choice_full');
  await g.press('craft');
  await g.until('Camp:1-2-1-', true);
  await g.press('gear1');
  await g.until('Camp:1-2-1-@1/6', true);
  await g.shot('edit');
  await g.press('help');
  await g.until('Camp:1-2-1-@1/6?', true);
  await g.shot('help');
  await g.press('chart');
  await g.shot('chart');
  await g.tap(960, 1070);
  await g.until('Camp:1-2-1-@1/6', true);

  // 煮汁を飲んだ後でも、同じ系統の2つ目が入る。変わり種を2つ使うと、両方の補正が付く
  await g.press('gear1', 'mat_core', 'mat_core', 'drink');
  await g.until('Camp:1-2-1-', true);
  r = (await g.run())!;
  check(r.brew, '煮汁を飲む');
  await g.press('mat_hide');
  await g.until('Camp:1-2-1-?', true);
  await g.press('pick_heal', 'mat_hide', 'pick_hard', 'gear4');
  await g.until('Camp:1-2-1-hide*heal+hide*hard@4/6', true);
  await g.shot('double');
  await g.press('slot1', 'mat_hide', 'pick_plain', 'gear4');
  await g.until('Camp:1-2-1-hide*heal+hide@4/6', true);
  await g.shot('left');
  await g.press('slot1', 'mat_hide', 'pick_hard', 'gear4', 'repair');
  await g.until('Camp:1-3-1-', true);
  r = (await g.run())!;
  check(r.gear[4]!.plus?.heal === 2 && r.gear[4]!.plus.block === 3, '変わり種2つの補正が両方付く');

  // 装備から引く：札で素材が入り、消費せずに戻れる。素材を替えても、装備は選んだまま
  await g.press('gear2');
  await g.until('Camp:1-3-1-@2/6', true);
  await g.shot('plans');
  await g.press('plan_hide');
  await g.until('Camp:1-3-1-hide@2/6', true);
  await g.press('slot0');
  await g.until('Camp:1-3-1-@2/6', true);
  await g.press('plan_fang');
  await g.until('Camp:1-3-1-fang@2/6', true);
  await g.shot('follow');
  await g.press('gear2');
  await g.until('Camp:1-3-1-@2/6', true);
  check((await g.run())!.mats.fang === r.mats.fang, '札を押しただけでは消費しない');
  await g.press('plan_fang', 'reforge');
  await g.until('Camp:1-4-1-', true);
  check((await g.run())!.gear[2]!.k === 'bone', '装備から引いて合成する');

  // 行き先へ進み、敵3体と強敵の戦い
  await g.press('leave');
  await g.until('Road:road-1');
  await g.shot('road');
  const atRoad = await g.run();
  await g.press('to_camp');
  await g.until('Camp:1-', false);
  await g.press('forecast');
  await g.shot('forecast');
  await g.tap(960, 1060);
  await g.press('next');
  await g.shot('next');
  await g.tap(960, 1060);
  await g.press('leave');
  await g.until('Road:road-1');
  check(JSON.stringify(await g.run()) === JSON.stringify(atRoad), '小釜へ戻っても、何も変わらない');
  await g.press('road0');
  await g.until('Battle:2-');
  await g.shot('strong');
  r = (await g.run())!;
  check(r.battle!.enemies.length === 3 && r.battle!.enemies[0]!.strong, '敵3体と強敵');
  await g.press('using');
  await g.shot('using');
  await g.done();

  // 無限煮会で負けると、何つ目の煮会まで挑んだかが出る
  const lost = await openGame(`${name}_lose`, options, false, '', making(['fang1'], 4, (x) => {
    startBattle(x, ['dragon']);
    // 無限煮会のボスは最初の行動が決まっていないので、攻撃にしておく
    x.battle!.enemies[0]!.step = 0;
    x.road = [];
    x.heroes[0]!.hp = 1;
    x.path = [['slime'], ['slime'], ['slime'], ['slime'], ['dragon']];
  }));
  await lost.tap(670, 510);
  await lost.until('Battle:1-0-');
  await lost.press('fist', 'act');
  await lost.until('Final:');
  await lost.shot('final');
  await lost.done();
  return `${name}：無限煮会の小釜、強化鍛錬、敵3体、敗北：成功`;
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
      await g.press('gear1');
      await g.until('Road:event-1@1', true);
      await g.shot('picked');
    }
    await g.press({ peddler: 'option_jar', spring: 'option_drink', forge: 'option_hammer', oddPot: 'option_taste' }[event]);
    await g.until('Camp:1-', false);
    await g.shot('after');
    const r = (await g.run())!;
    if (event === 'peddler') check(r.gear.at(-1)!.k === 'oddJar' && r.mats.fang === 2, '素材と不思議な壺を交換する');
    check(r.phase === 'camp' && r.road.length === 2 && !r.event, `${event} の後は小釜`);
    await g.done();
  }
  return `${name}：4つの出来事：成功`;
}

/** 無限煮会の壺と煮汁と煮物の付け替え：合成して、入れて、2つ同時に使う */
async function jars(name: string, options: BrowserContextOptions): Promise<string> {
  const state = making(['fang1', 'hide1', 'core1', 'mix2'], 4, (r) => {
    r.phase = 'camp';
    r.mats = { fang: 3, hide: 5, core: 2 };
    r.gear = (['tonic', 'sword', 'wand', 'shield'] as const).map((k, i) => ({ id: i + 1, k, d: 3, max: 3, up: 0, lv: 0 }));
    r.nextId = 20;
    // かじる敵は、壺の耐久も減らすので出さない
    r.road = [{ foes: [{ k: 'boar' }, { k: 'slime' }] }, { event: 'spring' }];
    r.fight = 1;
    r.path = [['slime'], [], [], ['dragon']];
    r.battle = null;
  });
  // 長い名前の煮物に、重ねた数が付いた時
  state.progress!.course.counts = { mix2: 2 };
  const g = await openGame(name, options, false, '', state);
  await g.tap(670, 510);
  await g.press('mat_hide', 'mat_hide', 'gear0');
  await g.shot('make');
  await g.press('reforge');
  await g.until('Camp:1-1-0-', true);
  await g.press('gear0', 'tidy');
  await g.shot('empty');
  for (const k of ['sword', 'wand']) {
    await g.press(...(k === 'sword' ? [] : ['gear0', 'tidy']), 'stuff');
    if (k === 'sword') await g.shot('stuff');
    await g.press('gear1', 'stuff_go');
  }
  let r = (await g.run())!;
  check(r.gear.length === 2 && r.gear[0]!.inside!.map((x) => x.k).join() === 'sword,wand', '壺に2つ入れる');
  await g.press('gear0', 'tidy');
  await g.shot('inside');
  await g.press('inside');
  await g.shot('inside_list');
  await g.tap(960, 1060);
  await g.press('gear0', 'mat_fang', 'mat_core');
  await g.shot('drink');
  await g.press('drink');
  await g.shot('drunk');
  check((await g.run())!.brew, '煮汁を飲む');
  // 煮物を外して、付け直す
  await g.press('using');
  await g.until('Relics:');
  await g.shot('relics');
  await g.press('fang1');
  check(!(await g.run())!.relics.includes('fang1'), '外すと、今の煮会からも外れる');
  // 初期煮物がない時は、外す物もない
  await g.press('fang1', 'back');
  await g.until('Camp:');
  await g.press('leave', 'road0');
  await g.until('Battle:2-0-');
  const jar = (await g.run())!.gear[0]!;
  await g.press(`gear${jar.id}`);
  await g.shot('pick');
  await g.press('in0', 'in1');
  await g.shot('picked');
  await g.press('jar_go');
  await g.shot('plan');
  await g.press('act');
  await g.until('Battle:2-2-');
  await g.shot('after');
  r = (await g.run())!;
  check(r.gear[0]!.d === jar.d - 2 && r.gear[0]!.inside!.every((x) => x.d === 2), '2つ使うと、壺の耐久が2減る');
  await g.done();

  // 枠がいっぱいの時に、不思議な壺を拾った
  state.run!.gear = (['tonic', 'sword', 'wand', 'shield', 'bone', 'pray'] as const).map((k, i) => ({ id: i + 1, k, d: 2, max: 3, up: 0, lv: 0 }));
  state.run!.found = true;
  state.run!.foundRelics = ['core1'];
  const f = await openGame(`${name}_found`, options, false, '', state);
  await f.tap(670, 510);
  await f.press('gear3');
  await f.shot('pick');
  await f.press('take');
  r = (await f.run())!;
  check(r.gear.some((x) => x.k === 'oddJar') && !r.gear.some((x) => x.k === 'shield') && !r.found, '選んだ装備を手放して、壺を持つ');
  await f.done();
  return `${name}：壺、煮汁、煮物の付け替え：成功`;
}

/** カスタムゲーム：歯車を7回押して開き、変えた数値で始める */
async function custom(name: string, options: BrowserContextOptions): Promise<string> {
  const g = await openGame(name, options, false);
  const field = g.page.locator('#custom [name="heroHp"]');
  await g.press('settings');
  await g.until('Settings:', true);
  for (let i = 0; i < 6; i++) await g.press('custom');
  check(!(await field.count()), '6回では開かない');
  await g.shot('gear');
  await g.press('custom');
  await field.fill('99');
  await field.press('Tab');
  await g.shot('panel');
  const start = g.page.locator('#custom .start').first();
  await start.click();
  check(!(await g.progress())?.course.custom, '1回押しただけでは始まらない');
  await start.click();
  await g.until('Style:', true);
  await pickStyle(g);
  check((await g.run())!.tune.heroHp === 99, '変えた数値で始まる');
  await g.press('settings', 'title');
  await g.until('Title:');
  await g.shot('title');
  await g.done();
  return `${name}：カスタムゲーム：成功`;
}

/** 煮会3に勝った記録から始める。初期煮物の付け外しと、称号 */
async function records(name: string, options: BrowserContextOptions): Promise<string> {
  const p = cleared();
  const record = { ...recordOf(p.course), bonusHp: 2 };
  p.records = Array.from({ length: 5 }, (_, i) => ({ ...structuredClone(record), style: (['guard', 'fist', 'blood', 'smith', 'last'] as const)[i]! }));
  p.titles = ['bare', 'keeper', 'deep'];
  p.toldExtra = true;
  p.codex.push('core2', 'fang3', 'mix2');
  check(p.course.bonusHp === 0, '元のコースは増えていない');
  p.course = { ...emptyCourse(), style: 'staff', offer: ['staff'] };
  const g = await openGame(name, options, false, '', { progress: p });
  await g.shot('title');
  await g.press('settings', 'titles');
  await g.until('Titles:', true);
  await g.press('title_keeper');
  await g.until('Titles:keeper', true);
  await g.shot('titles');
  await g.press('back');
  // 設定からは自分の記録が開き、戻ると設定
  await g.press('records');
  await g.until('Records:own:', true);
  await g.press('back');
  await g.until('Settings:');
  await g.press('back');
  await g.until('Title:');
  await g.press('records', 'record0');
  await g.until('Records:own:0', true);
  await g.shot('list');
  await g.press('go');
  check((await g.progress()).course.style === 'staff', '1回押しただけでは、今のコースは消えない');
  await g.press('go');
  await g.until('Carry:', true);
  await g.press('relics');
  await g.until('Relics:guard+fang1+hide1+mix3+fang1', true);
  await g.press('style');
  await g.until('Relics:fang1+hide1+mix3+fang1', true);
  await g.press('hide1');
  await g.shot('off');
  await g.press('hide1', 'style', 'back');
  await g.until('Carry:', true);
  await g.press('go');
  await g.until('Road:');
  const r = (await g.run())!;
  check(r.stew === 4 && r.style === 'guard' && r.title === 'keeper' && r.gear.length === 5, '記録の装備と、付けた称号で始まる');
  check(r.heroes[0]!.max === maxHp(r.tune, r.style, r.relics, 2 + r.tune.title.keeperHp), '最大体力に、入れなかった素材と称号の分が入る');
  await g.done();
  return `${name}：記録、称号、初期煮物の付け外し：成功`;
}

/** 記録のない人が、無限煮会入口のデフォルト記録から始める */
async function presets(name: string, options: BrowserContextOptions): Promise<string> {
  const g = await openGame(name, options, false);
  await g.press('records');
  await g.until('Records:default:', true);
  await g.shot('default');
  await g.press('tab_own');
  await g.until('Records:own:', true);
  await g.shot('empty');
  await g.press('back');
  for (const [i, id] of PRESET_IDS.entries()) {
    await g.press('records', `record${i}`, 'go');
    // 2つ目からは、今のコースを捨てるので、もう一度押す
    if (i) await g.press('go');
    await g.until('Carry:', true);
    if (i === 0) await g.shot('carry');
    await g.press('go');
    // 初めての時は、無限煮会の説明を読んでから
    if (i === 0) await g.press('extra_go');
    await g.until('Road:');
    const r = (await g.run())!;
    check(r.stew === 4 && r.gear.map((x) => x.k).join() === PRESETS[id].chest.map((x) => x.k).join(), `${id} の装備で、無限煮会4が始まる`);
    await g.shot(id);
    if (i < PRESET_IDS.length - 1) await g.press('settings', 'title');
  }
  const { road } = (await g.run())!;
  await g.press('road0');
  await g.until('foes' in road[0]! ? 'Battle:' : 'Road:event');
  await g.shot('battle');
  check((await g.progress()).codex.includes('core3'), 'デフォルト記録の煮物は、図鑑に載る');
  await g.done();
  return `${name}：無限煮会入口とデフォルト記録：成功`;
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
  await press('煮会2');
  await g.until('Battle:1-0-');
  let r = (await g.run())!;
  check(r.stew === 2 && r.seed === 42 && r.style === 'guard', '煮とシードと初期煮物を選んで始める');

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
  check(tune.winHeal === 3 && tune.repairCost === 1 && tune.repairBonus === 2 && tune.rank2 === 3 && tune.rank3 === 5 && tune.rageAfter === 8, '数値が今の煮会に反映する');
  check(tune.stews[1]!.hp === 2 && tune.stews[1]!.atk === 1.5 && tune.gear.flame.atk === 9 && tune.gear.spike.thorns === 4, '倍率と装備の数値が反映する');
  check(tune.discardHeal === 0 && tune.stewHeal === 50 && tune.carry[0] === 3 && tune.style.fistAtk === 9, '回復、引き継ぎ、初期煮物の数値が反映する');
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
  await page.waitForFunction(() => localStorage.getItem('plain-pot/run')!.includes('"k":"dragon","hp":78'), null, { timeout: 3000 * SLOW });
  await press('敵を後半の動きにする');
  check((await g.run())!.battle!.enemies[0]!.half, '後半の動きになる');
  await field('gear').selectOption('blaze');
  await press('足す');
  await field('style').selectOption('blood');
  r = (await g.run())!;
  check(r.gear.at(-1)!.k === 'blaze' && r.style === 'blood', '装備が足され、初期煮物が変わる');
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
  await press('煮会3');
  await g.until('Battle:1-0-');
  r = (await g.run())!;
  check(r.stew === 3 && r.path.length === 4 && r.heroes[0]!.max === 60 && r.style === 'smith', '戦の数と最大体力は次の煮会から反映する');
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
  await press('初期煮物を選ぶ画面へ');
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

/** 足した言語で、主な画面を回る。選んだ言語のファイルだけを読むことも確かめる */
const TOURS = ['menu', 'camp', 'battle'] as const;
async function tour(name: string, part: (typeof TOURS)[number], options: BrowserContextOptions): Promise<string> {
  const lang = langOf(name);
  const others = LANGS.filter((x) => x !== lang && x !== 'en').join('|');
  const p = cleared();
  p.records = [recordOf(p.course)];
  p.titles = ['bare', 'keeper', 'deep'];
  const steps: Record<(typeof TOURS)[number], () => Promise<void>> = {
    menu: async () => {
      const g = await openGame(name, options, false, '', { progress: p });
      const read = await g.page.evaluate(() => performance.getEntriesByType('resource').map((x) => x.name));
      const extra = read.filter((url) => new RegExp(`(new|one)_(${others})\\.woff2|/(${others})\\.gen`).test(url));
      check(!extra.length, `ほかの言語のファイルを読まない：${extra.join()}`);
      await g.shot('title');
      for (const id of ['', 'howto', 'guide']) {
        await g.press('settings', ...(id ? [id] : []));
        await g.shot(id || 'settings');
        if (id) await g.page.keyboard.press('Escape');
        await g.press('back');
      }
      for (const id of ['titles', 'credits', 'lang', 'records']) {
        await g.press('settings', id);
        await g.shot(id);
        await g.press('back', 'back');
      }
      await g.press('relics');
      await g.shot('relics');
      await g.press('back', 'resume');
      await g.until('Final:choose', true);
      await g.shot('final');
      await g.press('extra');
      await g.until('Carry:', true);
      await g.shot('carry');
      await g.press('go', 'extra_go');
      await g.until('Road:');
      await g.shot('road');
      await g.done();
    },
    camp: async () => {
      const g = await openGame(name, options, false, '', campState());
      await g.press('resume');
      await g.until('Camp:');
      await g.shot('camp');
      await g.press('mat_core', 'gear1');
      await g.shot('choice');
      await g.press('help');
      await g.shot('help');
      await g.page.keyboard.press('Escape');
      await g.press('leave');
      await g.until('Road:');
      await g.press('road1');
      await g.until('Road:event');
      await g.shot('event');
      await g.done();
    },
    battle: async () => {
      const g = await openGame(name, options, false);
      await g.press('start');
      await g.until('Style:', true);
      await g.shot('style');
      await pickStyle(g);
      await g.shot('battle');
      const shield = (await g.run())!.gear.find((x) => x.k === 'shield')!;
      await g.press(`gear${shield.id}`);
      await g.shot('plan');
      await g.press('act');
      await g.until('Battle:1-1-');
      await g.press('log');
      await g.shot('log');
      await g.press('logClose', 'help');
      await g.shot('help');
      await g.done();
    },
  };
  await steps[part]();
  return `${name}：主な画面：成功`;
}

/** 初めて開いた時だけ、言語を選ぶ。キーボードでも選べ、後から設定で変えられる */
async function language(name: string, options: BrowserContextOptions): Promise<string> {
  const g = await openGame(name, { ...options, locale: 'de-DE' }, false, '', { lang: null });
  const shown = () => g.page.evaluate(() => `${document.documentElement.lang} ${document.title} ${document.getElementById('rotate')!.textContent}`);
  check((await g.screen()) === 'Language:de', '端末の言語を勧める');
  await g.shot('choose');
  if (options.hasTouch) await g.press('lang_en');
  else for (const k of ['ArrowDown', 'ArrowUp', 'Enter']) await g.page.keyboard.press(k);
  await g.until('Title:', true);
  check((await shown()) === 'en Plain Pot Demo Turn your device sideways', `英語になる（今は ${await shown()}）`);
  await g.shot('title');
  // 初めての人が、1つ目の装備を選ぶ所まで
  await begin(g);
  const sword = (await g.run())!.gear.find((x) => x.k === 'sword')!;
  await g.press(`gear${sword.id}`);
  await g.shot('red');
  check((await g.progress()).tips.join() === 'choose', '装備を選んだら、1つ目の説明が終わる');
  await g.press('act');
  await g.until('Battle:1-1-');
  await g.shot('wear');
  check((await g.progress()).tips.join() === 'choose,red', '赤い所の説明は、使ったら終わる');
  await g.load();
  await g.press('settings', 'lang');
  await g.until('Language:en', true);
  await g.press('lang_fr');
  await g.until('Settings:', true);
  check((await shown()).startsWith('fr Plain Pot Demo Tournez'), `フランス語になる（今は ${await shown()}）`);
  await g.load();
  check((await shown()).startsWith('fr '), '読み直しても、選んだ言語で開く');
  await g.press('settings', 'lang', 'lang_ja');
  await g.until('Settings:', true);
  check((await shown()) === 'ja 素釜 横向きにしてください', `日本語になる（今は ${await shown()}）`);
  await g.shot('settings');
  await g.press('credits');
  await g.until('Credits:', true);
  await g.shot('credits');
  await g.press('back', 'back');
  await g.until('Title:', true);
  await g.load();
  await g.done();
  return `${name}：言語の選択と切り替え：成功`;
}

/** キーボードだけで初期煮物を選んで始め、1手進める。「最初から」は2回押し */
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
  await g.until('Battle:1-0-0@');
  await key('Enter');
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
  check((await g.run()) === null, '途中の煮会がなくなる');
  await g.done();
  return 'キーボードと「最初から」：成功';
}

async function portrait(): Promise<string> {
  const page: Page = await launch({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true });
  await page.goto(url);
  await page.waitForTimeout(300);
  check(await page.locator('#rotate').isVisible(), '縦向きの案内が出る');
  await page.context().browser()!.close();
  return '縦向きの案内：成功';
}

/** 検査の名前と中身。名前は、撮った画像の名前にもなる。_en などが付けば、その言語で遊ぶ。
 * 上から順に始めるので、長い物を先に置く。最後に1つだけ残って待つのを避ける
 */
const all: Record<string, (name: string) => Promise<string>> = {
  course: (n) => wholeCourse(n, PHONE),
  course_en: (n) => wholeCourse(n, PC),
  phone: (n) => oneHunt(n, PHONE, false),
  phone_en: (n) => oneHunt(n, PHONE, false),
  pc: (n) => oneHunt(n, SMALL, true),
  extra: (n) => extra(n, PC),
  extra_en: (n) => extra(n, PC),
  extra_phone: (n) => extra(n, PHONE),
  phone_extracamp: (n) => extraCamp(n, PHONE),
  phone_en_extracamp: (n) => extraCamp(n, PHONE),
  pc_extracamp: (n) => extraCamp(n, PC),
  phone_en_jars: (n) => jars(n, PHONE),
  phone_jars: (n) => jars(n, PHONE),
  pc_menu: (n) => menu(n, SMALL, true),
  phone_menu: (n) => menu(n, PHONE, false),
  debug: debugPanel,
  revive,
  settings: settingsAfterWin,
  pc_feel: (n) => feel(n, PC),
  phone_feel: (n) => feel(n, PHONE),
  pc_furnace: (n) => furnace(n, PC),
  phone_furnace: (n) => furnace(n, PHONE),
  pc_chips: (n) => chips(n, PC),
  phone_chips: (n) => chips(n, PHONE),
  events: (n) => events(n, PHONE),
  pc_jars: (n) => jars(n, PC),
  pc_records: (n) => records(n, PC),
  phone_records: (n) => records(n, PHONE),
  pc_presets: (n) => presets(n, PC),
  phone_presets: (n) => presets(n, PHONE),
  custom: (n) => custom(n, PHONE),
  keyboard,
  portrait,
  phone_en_menu: (n) => menu(n, PHONE, false),
  phone_en_chips: (n) => chips(n, PHONE),
  phone_en_furnace: (n) => furnace(n, PHONE),
  events_en: (n) => events(n, PHONE),
  phone_en_records: (n) => records(n, PHONE),
  phone_en_presets: (n) => presets(n, PHONE),
  revive_en: revive,
  ...Object.fromEntries(EXTRA_LANGS.flatMap((lang) => TOURS.map((part) => [`tour_${lang}_${part}`, (n: string) => tour(n, part, PHONE)]))),
  pc_language: (n) => language(n, PC),
  phone_language: (n) => language(n, PHONE),
};
/** 足した言語で、細かい画面まで回る。時間がかかるので、langs と書いた時だけ（訳した後と、公開の前） */
const langs = Object.fromEntries(
  EXTRA_LANGS.flatMap((lang) => [
    [`course_${lang}`, (n: string) => wholeCourse(n, PHONE)],
    [`extra_${lang}`, (n: string) => extra(n, PHONE)],
    [`phone_${lang}_extracamp`, (n: string) => extraCamp(n, PHONE)],
    [`phone_${lang}_jars`, (n: string) => jars(n, PHONE)],
    [`phone_${lang}_menu`, (n: string) => menu(n, PHONE, false)],
    [`phone_${lang}_chips`, (n: string) => chips(n, PHONE)],
    [`phone_${lang}_furnace`, (n: string) => furnace(n, PHONE)],
    [`events_${lang}`, (n: string) => events(n, PHONE)],
    [`phone_${lang}_records`, (n: string) => records(n, PHONE)],
    [`phone_${lang}_presets`, (n: string) => presets(n, PHONE)],
    [`revive_${lang}`, revive],
  ]),
);
const only = process.argv.slice(3).flatMap((k) => (k === 'langs' ? Object.keys(langs) : [k]));
if (only.length) Object.assign(all, langs);
const unknown = only.filter((k) => !all[k]);
if (unknown.length) throw new Error(`検査の名前が違う：${unknown.join('、')}`);
let queue = Object.entries(all).filter(([k]) => !only.length || only.includes(k));
let failed = false;
async function attempt(name: string, f: (name: string) => Promise<string>): Promise<void> {
  try {
    log(await f(name));
  } catch (e) {
    failed = true;
    log(`${name} ${e}`);
  }
}
// 1つずつ順に配るので、長い物がどの組にも入る
const [shard, shards] = (process.env.E2E_SHARD ?? '1/1').split('/').map(Number) as [number, number];
if (!(shard >= 1 && shard <= shards)) throw new Error(`E2E_SHARD が違う：${process.env.E2E_SHARD}`);
queue = queue.filter((_, i) => i % shards === shard - 1);
await Promise.all(
  Array.from({ length: Math.max(2, Math.min(14, availableParallelism() - 2)) }, async () => {
    for (let next = queue.shift(); next; next = queue.shift()) {
      await attempt(...next);
    }
  }),
);
if (low.size) log(`高さ${TOUCH_MIN}未満の押せる場所：${[...low].map(([id, h]) => `${id} ${h}`).join('、')}`);
if (spilt.size) {
  failed = true;
  log(`失敗：文字のはみ出しか重なり\n${[...spilt].map(([s, at]) => `  ${at}：${s}`).join('\n')}`);
}
await closeAll();
close();
process.exitCode = failed ? 1 : 0;
