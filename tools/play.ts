/** ゲームを自動で動かす時の部品。通しプレイと、紹介用の画像で使う */
import { chromium, type Browser, type BrowserContextOptions, type Page } from 'playwright';
import type { RelicId } from '../src/core/data/relics.ts';
import type { Tune } from '../src/core/data/tune.ts';
import type { Progress, StewRecord } from '../src/core/progress.ts';
import type { Run } from '../src/core/types.ts';
import { RUN_VERSION, type Settings } from '../src/platform/save.ts';
import { headlessShell } from './browser.ts';

const browsers: Browser[] = [];
/** ページを開く。1つのブラウザで同時に描くと遅いので、毎回分ける。webgl が false なら、WebGLのない端末と同じく Canvas で描かれる */
export async function launch(options: BrowserContextOptions, webgl = false): Promise<Page> {
  const args = webgl ? [] : ['--disable-gpu', '--disable-software-rasterizer'];
  const browser = await chromium.launch({ args, ...headlessShell() });
  browsers.push(browser);
  return (await browser.newContext(options)).newPage();
}
export const closeAll = (): Promise<unknown> => Promise.all(browsers.map((b) => b.close()));

export interface Saved {
  run?: Run;
  progress?: Progress;
  tune?: Tune;
  settings?: Partial<Settings>;
}
/** 保存してある状態から始める。入れるのは、最初に開いた時だけ */
export async function seed(page: Page, { run, progress, tune, settings }: Saved): Promise<void> {
  const store = { run: run && { version: RUN_VERSION, run }, progress, 'debug-tune': tune, settings };
  await page.addInitScript((entries) => {
    if (sessionStorage.getItem('ready')) return;
    sessionStorage.setItem('ready', '1');
    for (const [k, v] of entries) localStorage.setItem(`plain-pot/${k}`, v);
  }, Object.entries(store).filter(([, v]) => v).map(([k, v]): [string, string] => [k, JSON.stringify(v)]));
}

/** 名前の部品が押せるようになるまで待ち、画面の中の場所（1920×1080）を返す */
export async function tileAt(page: Page, id: string, timeout: number): Promise<[number, number]> {
  const found = await page.waitForFunction(
    (k) => {
      const { screen, tiles } = document.querySelector('canvas')?.dataset ?? {};
      return (screen !== 'busy' && JSON.parse(tiles ?? '{}')[k]) || null;
    },
    id,
    { timeout },
  );
  return (await found.jsonValue()) as [number, number];
}

/** 画面がその状態になり、押せるようになるまで待つ。exact なら完全に同じになるまで */
export async function waitScreen(page: Page, want: string, timeout: number, exact = false): Promise<void> {
  await page.waitForFunction(
    ([w, same]) => {
      const now = document.querySelector('canvas')?.dataset.screen ?? '';
      return same ? now === w : now.startsWith(w);
    },
    [want, exact] as const,
    { timeout },
  );
}

export const won = (relic: RelicId): StewRecord => ({ win: true, fight: 7, turns: 30, relic });
