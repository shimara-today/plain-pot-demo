/**
 * itch.io のページに載せる画像を作る。表紙、スクリーンショット、動くGIF。ゲームの本体には入れない。
 * 使い方：npm run promo（先にビルドもする）。出力は promo/
 */
import { mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import type { Page } from 'playwright';
import { startBattle } from '../src/core/battle.ts';
import { C, css } from '../src/game/theme.ts';
import { en, ja } from '../src/i18n/texts.gen.ts';
import { COLORS, paint } from './cover.ts';
import { gif } from './gif.ts';
import { closeAll, launch, type Saved } from './play.ts';
import { battle, camp, data, endless, gear, LANGS, play, pot, scene, type Lang } from './scenes.ts';
import { serveDist } from './serve.ts';

const OUT = 'promo';
mkdirSync(OUT, { recursive: true });
const { url, close } = await serveDist();
const open = (width: number, height: number): Promise<Page> => launch({ viewport: { width, height } });

async function shots(lang: Lang): Promise<void> {
  const list: [name: string, s: Saved, go: (g: Awaited<ReturnType<typeof play>>) => Promise<void>][] = [
    ['1_battle', battle, async (g) => (await g.until('Battle:'), g.press('gear1'))],
    ['2_camp', camp, async (g) => (await g.until('Camp:'), g.press('mat_fang', 'mat_core'))],
    ['3_cauldron', pot, (g) => g.until('Pot:')],
    ['4_dishes', camp, async (g) => (await g.until('Camp:'), g.press('settings', 'title', 'relics'))],
    ['5_endless', endless, (g) => g.until('Road:')],
  ];
  await Promise.all(
    list.map(async ([name, s, go]) => {
      const page = await open(1920, 1080);
      const g = await play(page, url, lang, s);
      await g.press('resume');
      await go(g);
      await page.mouse.move(5, 5);
      await page.waitForTimeout(200);
      await page.screenshot({ path: join(OUT, `${name}_${lang}.png`) });
      await page.context().browser()!.close();
    }),
  );
}

/** 表紙。大釜に寄り、題は釜の胴に置く */
async function cover(lang: Lang): Promise<void> {
  const page = await open(630, 500);
  const title = { ja: ja.title, en: en.title }[lang];
  const font = (part: string) => `@font-face{font-family:T${part};src:url(${data(`fonts/dela_gothic_one_${part}.woff2`, 'font/woff2')})}`;
  const [size, top] = lang === 'ja' ? [140, 228] : [56, 248];
  const line = css(C.deep);
  await page.setContent(`<style>
    ${font('latin')}${font('ja')}
    body{margin:0;width:630px;height:500px;overflow:hidden;position:relative}
    canvas{display:block;width:630px;height:500px;image-rendering:pixelated}
    h1{position:absolute;margin:0;left:0;right:0;top:${top}px;text-align:center;font:400 ${size}px/1.2 Tlatin,Tja;color:${css(C.ink)};white-space:nowrap;text-shadow:0 6px 0 ${line},-4px 0 0 ${line},4px 0 0 ${line},0 -4px 0 ${line}}
  </style><canvas width="126" height="100"></canvas><h1>${title}</h1>`);
  await page.evaluate(paint, COLORS);
  await page.evaluate(() => document.fonts.ready);
  await page.waitForTimeout(200);
  await page.screenshot({ path: join(OUT, `cover_${lang}.png`) });
  await page.context().browser()!.close();
}

/** 動くGIF。ゲームの時計を1コマずつ進めるので、撮る速さに左右されない */
async function film(lang: Lang): Promise<void> {
  const [w, h] = [640, 360];
  const STEP = 80;
  const page = await open(w, h);
  await page.addInitScript(() => {
    const raf = window.requestAnimationFrame.bind(window);
    const now = performance.now.bind(performance);
    let held = false;
    let at = 0;
    let queue: FrameRequestCallback[] = [];
    performance.now = () => (held ? at : now());
    window.requestAnimationFrame = (f) => (held ? queue.push(f) : raf((t) => (held ? queue.push(f) : f(t))));
    Object.assign(window, {
      hold: () => {
        at = now();
        held = true;
      },
      step: (ms: number) => {
        for (let i = 0; i < 5; i++) {
          at += ms / 5;
          const list = queue;
          queue = [];
          for (const f of list) f(at);
        }
      },
    });
  });
  const s = scene(1, [], (r) => {
    startBattle(r, ['wolf']);
    r.fight = 2;
    r.style = 'staff';
    r.gear = gear(['flint', 5, 1], ['shield', 5, 1], ['bone', 4, 1]);
    r.mats = { fang: 1, hide: 0, core: 2 };
    r.battle!.enemies[0]!.hp = r.battle!.enemies[0]!.max = 21;
  });
  const g = await play(page, url, lang, s);
  await g.press('resume');
  await g.until('Battle:');
  await page.mouse.move(2, 2);
  await page.evaluate(() => (window as unknown as { hold: () => void }).hold());
  const frames: Uint8Array[] = [];
  const delays: number[] = [];
  const shoot = async (n: number) => {
    for (let i = 0; i < n; i++) {
      const raw = await page.evaluate(
        ([cw, ch, ms]) => {
          (window as unknown as { step: (ms: number) => void }).step(ms!);
          const c = document.createElement('canvas');
          [c.width, c.height] = [cw!, ch!];
          const ctx = c.getContext('2d')!;
          ctx.imageSmoothingQuality = 'high';
          ctx.drawImage(document.querySelector('canvas')!, 0, 0, cw!, ch!);
          const px = ctx.getImageData(0, 0, cw!, ch!).data;
          let s = '';
          for (let k = 0; k < px.length; k += 8192) s += String.fromCharCode(...px.subarray(k, k + 8192));
          return btoa(s);
        },
        [w, h, STEP],
      );
      const f = new Uint8Array(Buffer.from(raw, 'base64'));
      // 止まっている間は、コマを増やさずに長く見せる
      if (frames.length && Buffer.compare(f, frames.at(-1)!) === 0) delays[delays.length - 1]! += STEP / 10;
      else {
        frames.push(f);
        delays.push(STEP / 10);
      }
    }
  };
  const screen = () => page.evaluate(() => document.querySelector('canvas')!.dataset.screen ?? '');
  const tap = async (id: string) => {
    const at = (await page.evaluate((k) => JSON.parse(document.querySelector('canvas')!.dataset.tiles ?? '{}')[k], id)) as [number, number] | undefined;
    if (!at) throw new Error(`${id} を押せない（今は ${await screen()}）`);
    await page.mouse.move((at[0] / 1920) * w, (at[1] / 1080) * h);
    await page.mouse.down();
    await shoot(1);
    await page.mouse.up();
    await shoot(1);
  };
  const wait = async (want: string) => {
    for (let i = 0; !(await screen()).startsWith(want); i++) {
      if (i > 60) throw new Error(`${want} にならない（今は ${await screen()}）`);
      await shoot(1);
    }
  };
  await shoot(8);
  await tap('gear1');
  await shoot(8);
  await tap('act');
  await wait('Battle:2-1-');
  await shoot(5);
  await tap('gear3');
  await shoot(8);
  await tap('act');
  await wait('Camp:');
  await shoot(10);
  await tap('mat_fang');
  await shoot(3);
  await tap('mat_core');
  await shoot(8);
  await tap('craft');
  await wait('Camp:2-0-1-');
  await shoot(18);
  const file = gif(w, h, frames, delays);
  writeFileSync(join(OUT, `play_${lang}.gif`), file);
  const secs = delays.reduce((a, b) => a + b, 0) / 100;
  console.log(`play_${lang}.gif：${frames.length}コマ、${secs}秒、${Math.round(file.length / 1024)}KB`);
  if (file.length > 3 * 1024 * 1024) throw new Error('GIFが3MBを超えた（itch.io の上限）');
  await page.context().browser()!.close();
}

try {
  // `node tools/promo.ts cover` なら、表紙だけ作り直す
  const only = process.argv[2] === 'cover';
  await Promise.all(LANGS.flatMap((lang) => [cover(lang), ...(only ? [] : [shots(lang), film(lang)])]));
  console.log(`${OUT}/ に書き出しました`);
} finally {
  await closeAll();
  close();
}
