/**
 * テストプレイ用のデバッグ画面。npm run dev か ?debug=1 の時だけ読み込まれる。
 * 遊ぶ人には見せないので、文章は i18n ではなくここに書く。
 */
import type Phaser from 'phaser';
import { endBattle, startBattle } from '../core/battle.ts';
import { makeGear } from '../core/camp.ts';
import { ENEMIES, type EnemyId } from '../core/data/enemies.ts';
import { GEAR_IDS, type GearId } from '../core/data/gear.ts';
import { LEVELS } from '../core/data/levels.ts';
import { EVENT_IDS, type EventId } from '../core/data/road.ts';
import { STYLE_IDS, type StyleId } from '../core/data/styles.ts';
import { isExtra } from '../core/data/extra.ts';
import { countOf, RELIC_IDS, relicSlots, type RelicId } from '../core/data/relics.ts';
import { STEWS } from '../core/data/extra.ts';
import { emptyCourse, courseDone, collect, usedSlots } from '../core/progress.ts';
import { clearGains } from '../core/road.ts';
import { slotsOf } from '../core/style.ts';
import { MAT_IDS, TRAIT_IDS, type Run } from '../core/types.ts';
import { el, formCss, numberInput, row, shield, tuneForm, type Child } from '../custom/form.ts';
import { session } from '../game/session.ts';
import { sceneFor } from '../game/scenes/flow.ts';
import { C, css } from '../game/theme.ts';
import { plain, t } from '../i18n/index.ts';
import { matName, relicAbout, stewName } from '../game/ui/widgets.ts';

const CSS = `
#debug-open { position: fixed; left: 0; top: 50%; transform: translateY(-50%); z-index: 10; padding: 14px 6px; border: 0; background: ${css(C.gold)}; color: ${css(C.dark)}; font: 700 16px sans-serif; writing-mode: vertical-rl; opacity: .75; cursor: pointer; }
#debug { inset: 0 auto 0 0; width: min(560px, 100vw); }
`;

export function mountDebug(game: Phaser.Game): void {
  session.loadTune();
  let armed = '';
  let message = '';
  const panel = el('div', { id: 'debug', className: 'tune-panel', hidden: true });
  const open = el('button', { id: 'debug-open', textContent: '調整' });
  open.onclick = () => {
    panel.hidden = false;
    render();
  };
  shield(panel, open);
  document.head.append(el('style', { textContent: formCss() + CSS }));
  document.body.append(open, panel);

  /** ゲームの画面を、今の状態に合わせて開き直す */
  const show = (key?: string) => {
    // Boot は、曲を読む間だけ残っている
    const now = game.scene.getScenes(true).find((s) => s.scene.key !== 'Boot');
    if (!now) return;
    const { run } = session;
    const playing = ['Battle', 'Camp', 'Road', 'Pot'].includes(now.scene.key);
    if (key) now.scene.start(key);
    else if (run && playing) now.scene.start(sceneFor(run));
    else if (playing) now.scene.start(session.result ? 'Final' : 'Title');
    else now.scene.restart();
  };
  /** 状態を変えて、保存し、両方の画面を描き直す */
  const change = (f: () => void, key?: string) => {
    f();
    session.save();
    show(key);
    render();
  };
  const button = (text: string, onclick: () => void, disabled = false) => el('button', { textContent: text, onclick, disabled });
  /** 2回押すと実行する */
  const sure = (text: string, f: () => void) =>
    button(armed === text ? 'もう一度押すと実行' : text, () => {
      const go = armed === text;
      armed = go ? '' : text;
      if (go) f();
      render();
    });
  const number = (name: string, value: number, set: (n: number) => void, base = value) => numberInput(name, value, set, render, base);
  const pick = (name: string, options: [string, string][], button: HTMLButtonElement) =>
    [el('select', { name }, ...options.map(([value, text]) => el('option', { value, textContent: text }))), button] as const;

  const tuneSection = (): Child[] =>
    tuneForm({
      tune: session.tune,
      message,
      render,
      say: (m) => (message = m),
      change: (next) => {
        session.setTune(next);
        show();
        render();
      },
    });

  const styleSelect = (name: string, value: StyleId | null) => {
    const select = el('select', { name }, ...STYLE_IDS.map((id) => el('option', { value: id, textContent: t(`style.${id}`) })));
    select.value = value ?? STYLE_IDS[0]!;
    return select;
  };

  function startSection(): Child[] {
    const { run } = session;
    const seed = el('input', { type: 'number', name: 'seed', value: `${run?.seed ?? 1}` });
    seed.style.width = '130px';
    const style = styleSelect('startStyle', session.course.style);
    /** i回の煮会を終えたコースにする。足りない分は勝ったことにする */
    const courseAt = (i: number) => {
      const old = courseDone(session.course) ? emptyCourse() : session.course;
      const skipped = { win: true, fight: 0, turns: 0, relic: null };
      const stews = Array.from({ length: i }, (_, n) => old.stews[n] ?? skipped);
      // 先の煮会へ進めるように、飛ばした煮会は勝ったことにする
      if (i >= STEWS) stews.forEach((h, n) => (stews[n] = { ...h, win: true }));
      session.progress.course = { ...old, ended: false, style: style.value as StyleId, stews };
    };
    const extraNo = el('input', { type: 'number', name: 'extraNo', value: `${Math.max(STEWS + 1, run?.stew ?? 0)}`, min: `${STEWS + 1}` });
    extraNo.style.width = '64px';
    const start = [
      el('h2', { textContent: '煮会を始める' }),
      el('div', {}, ...Array.from({ length: STEWS }, (_, i) =>
        button(stewName(i + 1), () =>
          change(() => {
            courseAt(i);
            session.begin([], seed.valueAsNumber | 0);
          }, 'Battle'),
        ),
      )),
      el('div', {}, '無限煮会 ', extraNo, ' ', button('無限煮会を始める', () =>
        change(() => {
          courseAt(Math.max(STEWS, Math.round(extraNo.valueAsNumber) - 1));
          // 持ち込む装備は、今の煮会の物。なければ直前の煮会の物
          if (run) session.course.chest = run.gear.map((g) => ({ ...g }));
          session.begin([], seed.valueAsNumber | 0);
        }, 'Road'),
      )),
      el('label', {}, '初期煮物 ', style),
      el('label', {}, 'シード ', seed),
      el('small', { textContent: '同じシードなら、同じ敵が同じ順に出る' }),
      el('div', {},
        button('初期煮物を選ぶ画面へ', () =>
          change(() => {
            session.progress.course = emptyCourse();
            session.run = null;
            session.openCourse(seed.valueAsNumber | 0);
          }, 'Style'),
        ),
        button('引き継ぎの画面へ', () =>
          change(() => {
            const chest = run?.gear ?? session.course.chest;
            courseAt(Math.min(STEWS - 1, Math.max(1, session.course.stews.length)));
            session.course.chest = chest.map((g) => ({ ...g }));
            session.run = null;
          }, 'Carry'),
        ),
      ),
    ];
    if (!run || run.phase === 'pot') return start;
    return [...start, ...stewSection(run)];
  }

  function stewSection(run: Run): Child[] {
    const hero = run.heroes[0]!;
    const inBattle = run.phase === 'battle';
    const enemyOptions = [...LEVELS.flat(), ...Object.keys(ENEMIES).map((k) => [k as EnemyId])]
      .map((g): [string, string] => [g.join('+'), g.map((k) => t(`enemy.${k}`)).join('＋')])
      .filter(([v], i, all) => all.findIndex(([w]) => w === v) === i);
    const goTo = (n: number) => {
      run.fight = n - 1;
      clearGains(run);
      run.road = [];
      run.event = null;
      startBattle(run, run.path[n - 1]!);
    };
    const [fight, jump] = pick(
      'fight',
      run.path.flatMap((g, i): [string, string][] => (g.length ? [[`${i + 1}`, `${i + 1}戦目　${g.map((k) => t(`enemy.${k}`)).join('＋')}`]] : [])),
      button('移る', () => change(() => goTo(Number(fight.value)), 'Battle')),
    );
    fight.value = `${run.fight}`;
    const [enemy, meet] = pick(
      'enemy',
      enemyOptions,
      button(inBattle ? '今の敵を替える' : '次の敵を替える', () =>
        change(() => {
          const n = inBattle ? run.fight : run.fight + 1;
          run.path[n - 1] = enemy.value.split('+') as EnemyId[];
          if (inBattle) goTo(n);
          else if (run.phase === 'road') run.road = Array.from({ length: 2 }, () => ({ foes: run.path[n - 1]!.map((k) => ({ k })) }));
          else run.road = [];
        }),
      ),
    );
    const [event, force] = pick(
      'event',
      EVENT_IDS.map((id) => [id, t(`event.${id}`)]),
      button('出来事を起こす', () =>
        change(() => {
          run.fight = Math.min(run.path.length - 1, Math.max(1, run.fight));
          run.battle = null;
          run.road = [];
          run.phase = 'event';
          run.event = event.value as EventId;
        }, 'Road'),
      ),
    );
    const [gear, add] = pick(
      'gear',
      GEAR_IDS.filter((k) => k !== 'fist').map((k) => [k, t(`gear.${k}`)]),
      button('足す', () => change(() => run.gear.push(makeGear(run, gear.value as GearId, true))), run.gear.length >= slotsOf(run.tune, run.style)),
    );
    const finish = (win: boolean) => () =>
      change(() => {
        endBattle(run, win);
        if (win) collect(session.progress, run);
        // 最後の煮会に負けた時は、大釜を通らない
        if (session.skipsPot) session.finish();
      });
    const setRelic = (id: RelicId, on: boolean) => () =>
      change(() => {
        run.relics = on ? [...run.relics, id] : run.relics.filter((x) => x !== id);
        const { course } = session;
        if (on && !course.owned.includes(id)) course.owned.push(id);
        course.equipped = isExtra(run.stew) ? [...run.relics] : [...new Set(run.relics)];
      });

    return [
      el('h2', { textContent: `${stewName(run.stew)}（${run.fight}/${run.path.length}戦目）` }),
      el('div', {}, button('勝つ', finish(true), !inBattle), button('負ける', finish(false), !inBattle)),
      el('div', {}, fight, ' ', jump),
      el('div', {}, enemy, ' ', meet),
      el('div', {}, '体力 ', number('hp', hero.hp, (n) => change(() => (hero.hp = Math.min(hero.max, Math.max(1, Math.round(n)))))), ` / ${hero.max}`),
      el('div', {},
        'トゲ ', number('thorns', hero.thorns, (n) => change(() => (hero.thorns = Math.max(0, Math.round(n))))),
        ' 気弱 ', number('weak', hero.weak, (n) => change(() => (hero.weak = Math.max(0, Math.round(n))))),
      ),
      el('div', {}, button('敵を後半の動きにする', () => change(() => {
        for (const e of run.battle!.enemies) if (ENEMIES[e.k].half) Object.assign(e, { half: true, step: 0 });
      }), !inBattle)),
      el('div', {}, '初期煮物 ', (() => {
        const select = styleSelect('style', run.style);
        select.onchange = () => change(() => (run.style = session.course.style = select.value as StyleId));
        return select;
      })()),
      el('div', {}, ...MAT_IDS.map((k) => el('label', {}, `${t(`mat.${k}`)} `, number(`mat_${k}`, run.mats[k], (n) => change(() => (run.mats[k] = Math.max(0, Math.round(n)))))))),
      ...MAT_IDS.map((k) => el('div', {}, ...TRAIT_IDS.map((x) =>
        el('label', {}, `${matName(k, x)} `, number(`fine_${k}_${x}`, run.fine[k][x] ?? 0, (n) => change(() => {
          const count = Math.max(0, Math.round(n));
          if (count) run.fine[k][x] = count;
          else delete run.fine[k][x];
        })))))),
      el('div', {}, event, ' ', force),
      el('div', {}, button('今の敵を強敵にする', () => change(() => {
        for (const e of run.battle!.enemies) Object.assign(e, { strong: true });
      }), !inBattle)),
      el('h2', { textContent: '持っている装備' }),
      el(
        'table', {},
        ...run.gear.map((g, i) =>
          row(
            t(`gear.${g.k}`),
            el('span', {}, '耐久 ', number(`d${i}`, g.d, (n) => change(() => (g.d = Math.min(g.max, Math.max(0, Math.round(n))))))),
            el('span', {}, '最大 ', number(`max${i}`, g.max, (n) => change(() => {
              g.max = Math.max(1, Math.round(n));
              g.d = Math.min(g.d, g.max);
            }))),
            el('span', {}, 'Lv ', number(`lv${i}`, g.lv, (n) => change(() => (g.lv = Math.max(0, Math.round(n)))))),
            button('消す', () => change(() => run.gear.splice(i, 1))),
          ),
        ),
      ),
      el('div', {}, gear, ' ', add),
      el('h2', { textContent: `煮物（${relicSlots(run.stew)}つまで）` }),
      ...RELIC_IDS.map((id) => {
        const on = run.relics.includes(id);
        const [name, text] = [t(`relic.${id}`), plain(relicAbout(id, Math.max(1, countOf(run.relics, id))))];
        const full = usedSlots(session.course) >= relicSlots(run.stew);
        const check = el('input', { type: 'checkbox', name: id, checked: on, disabled: !on && full, onchange: setRelic(id, !on) });
        // 重ねた数。使われるのは無限煮会だけ
        const times = on
          ? number(`count_${id}`, countOf(run.relics, id), (n) => change(() => {
              const count = Math.min(9, Math.max(1, Math.round(n)));
              run.relics = [...run.relics.filter((x) => x !== id), ...Array<RelicId>(count).fill(id)];
              session.course.counts[id] = count;
              if (isExtra(run.stew)) session.course.equipped = [...run.relics];
            }))
          : '';
        return el('div', {}, el('label', {}, check, ` ${name} `, el('small', { textContent: text })), times);
      }),
      el('small', { textContent: '煮会の最初に働く物（最大体力、最初の素材や装備）は、次の煮会から' }),
    ];
  }

  function render(): void {
    if (panel.hidden) return;
    const top = panel.scrollTop;
    panel.replaceChildren(
      el('button', { className: 'close', textContent: '閉じる', onclick: () => { panel.hidden = true; message = armed = ''; } }),
      ...startSection(),
      el('small', { textContent: '数値の多くはすぐ反映する。最大体力、戦の数、枠は次の煮会から、敵の体力は次の戦から' }),
      ...tuneSection(),
      el('h2', { textContent: '記録' }),
      sure('記録をすべて消す', () => {
        session.wipe();
        show('Title');
      }),
    );
    panel.scrollTop = top;
  }
}
