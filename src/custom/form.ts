/** 数値を変える欄。カスタムゲームの画面とデバッグ画面で使い回す。Phaser は使わず、HTML の入力欄で作る */
import { GEAR_IDS } from '../core/data/gear.ts';
import { DEFAULT_TUNE, changedOnly, readTune, type GearNumbers, type Tune } from '../core/data/tune.ts';
import { C, css, FONT, family } from '../game/theme.ts';
import { t } from '../i18n/index.ts';

type Plain = Exclude<keyof Tune, 'stews' | 'gear' | 'carry' | 'style' | 'extra' | 'title'>;
const keys = <T extends object>(o: T) => Object.keys(o) as (keyof T & string)[];
const SCALARS = keys(DEFAULT_TUNE).filter((k): k is Plain => typeof DEFAULT_TUNE[k] === 'number');
const GEAR_COLUMNS: readonly (keyof GearNumbers)[] = ['atk', 'all', 'block', 'heal', 'thorns', 'd'];

/** 言語で字の種類が替わるので、開くたびに作る */
export const formCss = (): string => `
.tune-panel { position: fixed; z-index: 11; box-sizing: border-box; overflow: auto; padding: 12px 16px 40px; background: ${css(C.deep)}f2; color: ${css(C.ink)}; font: 14px/1.5 ${family(FONT.body)}; }
.tune-panel[hidden] { display: none; }
.tune-panel h2 { margin: 18px 0 6px; font-size: 16px; color: ${css(C.gold)}; }
.tune-panel table { border-collapse: collapse; }
.tune-panel td { padding: 3px 8px 3px 0; text-align: left; font-weight: 400; white-space: nowrap; }
.tune-panel small { color: ${css(C.mut)}; }
.tune-panel input[type=number] { width: 54px; }
.tune-panel input, .tune-panel select, .tune-panel button, .tune-panel textarea { font: inherit; padding: 5px 8px; border: 1px solid ${css(C.line)}; background: ${css(C.panel)}; color: inherit; }
.tune-panel input.changed { border-color: ${css(C.gold)}; background: ${css(C.line)}; }
.tune-panel button { cursor: pointer; margin: 2px 4px 2px 0; }
.tune-panel button:disabled { opacity: .4; }
.tune-panel textarea { width: 100%; height: 72px; box-sizing: border-box; }
.tune-panel label { display: inline-block; margin-right: 12px; }
.tune-panel .close { position: sticky; top: 0; float: right; background: ${css(C.gold)}; color: ${css(C.dark)}; }
`;

export type Child = Node | string;
export function el<K extends keyof HTMLElementTagNameMap>(tag: K, props: Partial<HTMLElementTagNameMap[K]> = {}, ...children: Child[]): HTMLElementTagNameMap[K] {
  const e = Object.assign(document.createElement(tag), props);
  e.append(...children);
  return e;
}
export const row = (...cells: Child[]) => el('tr', {}, ...cells.map((c) => el('td', {}, c)));

/** ゲームの画面に重ねる入れ物。ゲームに、入力欄の文字と押下を渡さない */
export function shield(...nodes: HTMLElement[]): void {
  for (const node of nodes) {
    for (const type of ['keydown', 'keyup'] as const) node.addEventListener(type, (e) => e.stopPropagation());
    // Phaser は画面の外の押下も拾い、同じ場所の物を押してしまうので、ここで止める
    for (const type of ['mousedown', 'mouseup', 'touchstart', 'touchend'] as const)
      node.addEventListener(type, (e) => e.stopPropagation(), { passive: true });
  }
}

export function numberInput(name: string, value: number, set: (n: number) => void, render: () => void, base = value, step = 1): HTMLInputElement {
  const i = el('input', { type: 'number', name, value: `${value}`, step: `${step}`, min: '0' });
  i.classList.toggle('changed', value !== base);
  i.onchange = () => {
    if (Number.isFinite(i.valueAsNumber)) set(i.valueAsNumber);
    else render();
  };
  return i;
}

export interface FormOpts {
  tune: Tune;
  message: string;
  render: () => void;
  say: (message: string) => void;
  /** 使える値に直した、新しい数値を渡す。描き直すのは受け取った側 */
  change: (next: Tune) => void;
}

export function tuneForm({ tune, message, render, say, change }: FormOpts): Child[] {
  const num = (name: string, value: number, base: number, set: (x: Tune, n: number) => void, step = 1) =>
    numberInput(
      name,
      value,
      (n) => {
        const next = structuredClone(tune);
        set(next, n);
        change(readTune(next));
      },
      render,
      base,
      step,
    );
  const button = (text: string, onclick: () => void) => el('button', { textContent: text, onclick });
  const title = (text: string) => el('h2', { textContent: text });
  const text = el('textarea', { name: 'json', value: JSON.stringify(changedOnly(tune)) });
  return [
    title(t('tune.main')),
    el('table', {}, ...SCALARS.map((k) => row(t(`tune.${k}`), num(k, tune[k], DEFAULT_TUNE[k], (x, n) => (x[k] = n))))),
    title(t('tune.foes')),
    el(
      'table', {},
      row('', t('tune.hp'), t('tune.atk')),
      ...tune.stews.map((l, i) => {
        const base = DEFAULT_TUNE.stews[i]!;
        return row(
          t('stewOf', { n: i + 1 }),
          num(`stew${i}_hp`, l.hp, base.hp, (x, n) => (x.stews[i]!.hp = n), 0.05),
          num(`stew${i}_atk`, l.atk, base.atk, (x, n) => (x.stews[i]!.atk = n), 0.05),
        );
      }),
    ),
    title(t('tune.carry')),
    el('table', {}, ...tune.carry.map((n, i) => row(t('tune.carryAfter', { stew: t('stewOf', { n: i + 1 }) }), num(`carry${i}`, n, DEFAULT_TUNE.carry[i]!, (x, v) => (x.carry[i] = v))))),
    title(t('tune.styleTitle')),
    el('table', {}, ...keys(tune.style).map((k) => row(t(`tune.style.${k}`), num(k, tune.style[k], DEFAULT_TUNE.style[k], (x, v) => (x.style[k] = v))))),
    title(t('tune.titleTitle')),
    el('table', {}, ...keys(tune.title).map((k) => row(t(`tune.title.${k}`), num(`title_${k}`, tune.title[k], DEFAULT_TUNE.title[k], (x, v) => (x.title[k] = v))))),
    title(t('tune.extraTitle')),
    el('table', {}, ...keys(tune.extra).map((k) => row(t(`tune.extra.${k}`), num(`extra_${k}`, tune.extra[k], DEFAULT_TUNE.extra[k], (x, v) => (x.extra[k] = v))))),
    title(t('tune.gearTitle')),
    el(
      'table', {},
      row('', ...GEAR_COLUMNS.map((c) => t(`tune.gear.${c}`))),
      ...GEAR_IDS.map((g) =>
        row(
          t(`gear.${g}`),
          ...GEAR_COLUMNS.map((c) =>
            g === 'fist' && c === 'd' ? t('tune.unbreak') : num(`${g}_${c}`, tune.gear[g][c], DEFAULT_TUNE.gear[g][c], (x, n) => (x.gear[g][c] = n)),
          ),
        ),
      ),
    ),
    title(t('tune.changed')),
    text,
    button(t('tune.copy'), () => {
      const done = (key: 'tune.copied' | 'tune.copyFailed') => {
        say(t(key));
        render();
      };
      // スマホから http で開いた時などは、コピーの機能が使えない
      if (navigator.clipboard) navigator.clipboard.writeText(text.value).then(() => done('tune.copied'), () => done('tune.copyFailed'));
      else done('tune.copyFailed');
    }),
    button(t('tune.paste'), () => {
      try {
        const next = readTune(JSON.parse(text.value));
        say(t('tune.pasted'));
        change(next);
      } catch {
        say(t('tune.badValue'));
        render();
      }
    }),
    button(t('tune.reset'), () => change(structuredClone(DEFAULT_TUNE))),
    el('div', { className: 'message', textContent: message }),
  ];
}
