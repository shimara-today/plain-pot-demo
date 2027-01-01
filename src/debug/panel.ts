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
import { countOf, RELIC_IDS, RELIC_SLOTS, type RelicId } from '../core/data/relics.ts';
import { DEFAULT_TUNE, changedOnly, readTune, type GearNumbers, type Tune } from '../core/data/tune.ts';
import { STEWS } from '../core/data/extra.ts';
import { emptyCourse, courseDone } from '../core/progress.ts';
import { slotsOf } from '../core/style.ts';
import { MAT_IDS, type Run } from '../core/types.ts';
import { session } from '../game/session.ts';
import { sceneFor } from '../game/scenes/flow.ts';
import { t } from '../i18n/index.ts';
import { relicAbout } from '../game/ui/widgets.ts';

const NEXT_STEW = '次の煮から';
const SCALARS: [key: Exclude<keyof Tune, 'stews' | 'gear' | 'carry' | 'style' | 'extra'>, name: string, when: string][] = [
  ['fights', '1煮の戦の数（2〜12）', NEXT_STEW],
  ['heroHp', '狩人の最大体力', NEXT_STEW],
  ['winHeal', '勝つたびに回復', 'すぐ'],
  ['rageAfter', '敵の攻撃が上がり始めるターン', 'すぐ'],
  ['repairCost', '鍛錬に使う素材（1か2）', 'すぐ'],
  ['repairBonus', '鍛錬で増える最大耐久', 'すぐ'],
  ['rank2', '★2に必要な素材', 'すぐ'],
  ['rank3', '★3に必要な素材', 'すぐ'],
  ['discardHeal', '手放すと回復（1で有効）', 'すぐ'],
  ['stewHeal', '次の煮の前に戻る体力（%）', NEXT_STEW],
];
const STYLE_NUMBERS: [key: keyof Tune['style'], name: string][] = [
  ['guardBlock', '盾：守りの追加'],
  ['guardThorns', '盾：戦の始めのトゲ'],
  ['bloodHeal', '血：攻撃のたびの回復'],
  ['bloodHpDown', '血：最大体力の減り'],
  ['staffAll', '杖：全体攻撃の追加'],
  ['smithBonus', '鍛冶：最大耐久の追加'],
  ['fistAtk', '拳：素手の追加'],
  ['fistSlots', '拳：装備の枠（3〜6）'],
  ['lastMult', '散り際：壊れる一振りの倍率'],
];
const EXTRA_NUMBERS: [key: keyof Tune['extra'], name: string][] = [
  ['fights', '1煮の戦の数（2〜12）'],
  ['hpGrow', '1煮ごとの敵の体力（%）'],
  ['atkGrow', '1煮ごとの敵の攻撃（%）'],
  ['lvRate', '段1つで増える効果（%）'],
  ['great', '上出来の確率（%）'],
  ['shieldGreat', '盾の上出来の確率（%）'],
  ['strongHp', '強敵の体力（%）'],
  ['strongAtk', '強敵の攻撃（%）'],
  ['fineDrop', '普通の敵の上質な素材（%）'],
  ['fineAtk', '上質な牙の攻撃'],
  ['fineBlock', '上質な皮の守り'],
  ['fineHeal', '上質な核の回復'],
  ['mixThorns', '牙と皮のトゲ'],
  ['mixAll', '牙と核の全体'],
  ['mixHeal', '皮と核の回復'],
  ['eventChance', '出来事が出る確率（%）'],
  ['springHeal', '湧き水の回復（%）'],
  ['forgeHp', '鍛冶場で失う体力'],
  ['oddPotHp', '怪しい鍋で失う体力（%）'],
];
const GEAR_COLUMNS: [key: keyof GearNumbers, name: string][] = [
  ['atk', '攻撃'],
  ['all', '全体'],
  ['block', '守り'],
  ['heal', '回復'],
  ['thorns', 'トゲ'],
  ['d', '耐久'],
];

const CSS = `
#debug-open { position: fixed; left: 0; top: 50%; transform: translateY(-50%); z-index: 10; padding: 14px 6px; border: 0; border-radius: 0 10px 10px 0; background: #ff8258; color: #2a0f07; font: 700 16px sans-serif; writing-mode: vertical-rl; opacity: .75; cursor: pointer; }
#debug { position: fixed; inset: 0 auto 0 0; z-index: 11; width: min(560px, 100vw); box-sizing: border-box; overflow: auto; padding: 12px 16px 40px; background: #10211ff2; color: #f6f0e1; font: 14px/1.5 sans-serif; }
#debug[hidden] { display: none; }
#debug h2 { margin: 18px 0 6px; font-size: 16px; color: #ff8258; }
#debug table { border-collapse: collapse; }
#debug td, #debug th { padding: 3px 8px 3px 0; text-align: left; font-weight: 400; }
#debug small { color: #b3cbc4; }
#debug input[type=number] { width: 64px; }
#debug input, #debug select, #debug button, #debug textarea { font: inherit; padding: 5px 8px; border-radius: 6px; border: 1px solid #3b6c66; background: #1e4340; color: inherit; }
#debug input.changed { border-color: #ff8258; background: #7a2b1b; }
#debug button { cursor: pointer; margin: 2px 4px 2px 0; }
#debug button:disabled { opacity: .4; }
#debug textarea { width: 100%; height: 72px; box-sizing: border-box; }
#debug label { display: inline-block; margin-right: 12px; }
#debug .close { position: sticky; top: 0; float: right; background: #ff8258; color: #2a0f07; }
`;

type Child = Node | string;
function el<K extends keyof HTMLElementTagNameMap>(tag: K, props: Partial<HTMLElementTagNameMap[K]> = {}, ...children: Child[]): HTMLElementTagNameMap[K] {
  const e = Object.assign(document.createElement(tag), props);
  e.append(...children);
  return e;
}

export function mountDebug(game: Phaser.Game): void {
  session.loadTune();
  let armed = '';
  let message = '';
  const panel = el('div', { id: 'debug', hidden: true });
  const open = el('button', { id: 'debug-open', textContent: '調整' });
  open.onclick = () => {
    panel.hidden = false;
    render();
  };
  // ゲームのキー操作に、入力欄の文字を渡さない
  for (const type of ['keydown', 'keyup'] as const) panel.addEventListener(type, (e) => e.stopPropagation());
  // Phaser は画面の外の押下も拾い、同じ場所の物を押してしまうので、ここで止める
  for (const type of ['mousedown', 'mouseup', 'touchstart', 'touchend'] as const)
    for (const node of [panel, open]) node.addEventListener(type, (e) => e.stopPropagation(), { passive: true });
  document.head.append(el('style', { textContent: CSS }));
  document.body.append(open, panel);

  /** ゲームの画面を、今の状態に合わせて開き直す */
  const show = (key?: string) => {
    const now = game.scene.getScenes(true)[0];
    if (!now || now.scene.key === 'Boot') return;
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
  const number = (name: string, value: number, set: (n: number) => void, base = value, step = 1) => {
    const i = el('input', { type: 'number', name, value: `${value}`, step: `${step}`, min: '0' });
    i.classList.toggle('changed', value !== base);
    i.onchange = () => {
      if (Number.isFinite(i.valueAsNumber)) set(i.valueAsNumber);
      else render();
    };
    return i;
  };
  const row = (...cells: Child[]) => el('tr', {}, ...cells.map((c) => el('td', {}, c)));
  const pick = (name: string, options: [string, string][], button: HTMLButtonElement) =>
    [el('select', { name }, ...options.map(([value, text]) => el('option', { value, textContent: text }))), button] as const;

  function tuneSection(): Child[] {
    const { tune } = session;
    const edit = (f: (x: Tune) => void) => (): void => {
      const next = structuredClone(tune);
      f(next);
      session.setTune(readTune(next));
      show();
      render();
    };
    const num = (name: string, value: number, base: number, set: (x: Tune, n: number) => void, step = 1) =>
      number(name, value, (n) => edit((x) => set(x, n))(), base, step);

    const text = el('textarea', { name: 'json', value: JSON.stringify(changedOnly(tune)) });
    return [
      el('h2', { textContent: '数値' }),
      el('table', {}, ...SCALARS.map(([k, name, when]) => row(name, num(k, tune[k], DEFAULT_TUNE[k], (x, n) => (x[k] = n)), el('small', { textContent: when })))),
      el('h2', { textContent: '敵の強さ（倍率）' }),
      el(
        'table', {},
        row('', '体力', '攻撃'),
        ...tune.stews.map((l, i) => {
          const base = DEFAULT_TUNE.stews[i]!;
          return row(
            `${i + 1}煮目`,
            num(`stew${i}_hp`, l.hp, base.hp, (x, n) => (x.stews[i]!.hp = n), 0.05),
            num(`stew${i}_atk`, l.atk, base.atk, (x, n) => (x.stews[i]!.atk = n), 0.05),
          );
        }),
      ),
      el('small', { textContent: '攻撃はすぐ、体力は次の戦いから' }),
      el('h2', { textContent: '引き継ぐ装備の数' }),
      el('table', {}, ...tune.carry.map((n, i) => row(`${i + 1}煮目の後`, num(`carry${i}`, n, DEFAULT_TUNE.carry[i]!, (x, v) => (x.carry[i] = v))))),
      el('h2', { textContent: '流儀の数値' }),
      el('table', {}, ...STYLE_NUMBERS.map(([k, name]) => row(name, num(k, tune.style[k], DEFAULT_TUNE.style[k], (x, v) => (x.style[k] = v))))),
      el('small', { textContent: '効果はすぐ。最大体力と枠、最初の装備は次の煮から' }),
      el('h2', { textContent: '追い煮の数値' }),
      el('table', {}, ...EXTRA_NUMBERS.map(([k, name]) => row(name, num(`extra_${k}`, tune.extra[k], DEFAULT_TUNE.extra[k], (x, v) => (x.extra[k] = v))))),
      el('h2', { textContent: '装備' }),
      el(
        'table', {},
        row('', ...GEAR_COLUMNS.map(([, name]) => name)),
        ...GEAR_IDS.map((g) =>
          row(
            t(`gear.${g}`),
            ...GEAR_COLUMNS.map(([c]) =>
              g === 'fist' && c === 'd' ? '壊れない' : num(`${g}_${c}`, tune.gear[g][c], DEFAULT_TUNE.gear[g][c], (x, n) => (x.gear[g][c] = n)),
            ),
          ),
        ),
      ),
      el('small', { textContent: '効果はすぐ、耐久は次に手に入れる物から' }),
      el('h2', { textContent: '変えた値' }),
      text,
      button('値をコピー', () => {
        const done = (s: string) => {
          message = s;
          render();
        };
        // スマホから http で開いた時などは、コピーの機能が使えない
        if (navigator.clipboard) navigator.clipboard.writeText(text.value).then(() => done('コピーしました'), () => done('コピーできませんでした。上の欄から選んでコピーしてください'));
        else done('コピーできませんでした。上の欄から選んでコピーしてください');
      }),
      button('欄の値を使う', () => {
        try {
          const v = readTune(JSON.parse(text.value));
          message = '反映しました';
          session.setTune(v);
          show();
        } catch {
          message = '読めない値です';
        }
        render();
      }),
      button('初期値に戻す', () => {
        session.setTune(structuredClone(DEFAULT_TUNE));
        show();
        render();
      }),
      el('div', { className: 'message', textContent: message }),
    ];
  }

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
    /** i煮を終えたコースにする。足りない分は勝ったことにする */
    const courseAt = (i: number) => {
      const old = courseDone(session.course) ? emptyCourse() : session.course;
      const skipped = { win: true, fight: 0, turns: 0, relic: null };
      const stews = Array.from({ length: i }, (_, n) => old.stews[n] ?? skipped);
      // 先の煮へ進めるように、飛ばした煮は勝ったことにする
      if (i >= STEWS) stews.forEach((h, n) => (stews[n] = { ...h, win: true }));
      session.progress.course = { ...old, ended: false, style: style.value as StyleId, stews };
    };
    const extraNo = el('input', { type: 'number', name: 'extraNo', value: `${Math.max(STEWS + 1, run?.stew ?? 0)}`, min: `${STEWS + 1}` });
    extraNo.style.width = '64px';
    const start = [
      el('h2', { textContent: '煮を始める' }),
      el('div', {}, ...Array.from({ length: STEWS }, (_, i) =>
        button(`${i + 1}煮目`, () =>
          change(() => {
            courseAt(i);
            session.begin([], seed.valueAsNumber | 0);
          }, 'Battle'),
        ),
      )),
      el('div', {}, '追い煮 ', extraNo, ' 煮目 ', button('追い煮を始める', () =>
        change(() => {
          courseAt(Math.max(STEWS, Math.round(extraNo.valueAsNumber) - 1));
          // 持ち込む装備は、今の煮の物。なければ直前の煮の物
          if (run) session.course.chest = run.gear.map((g) => ({ ...g }));
          session.begin([], seed.valueAsNumber | 0);
        }, 'Road'),
      )),
      el('label', {}, '流儀 ', style),
      el('label', {}, 'シード ', seed),
      el('small', { textContent: '同じシードなら、同じ敵が同じ順に出る' }),
      el('div', {},
        button('流儀を選ぶ画面へ', () =>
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
      run.loot = [];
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
        // 最後の煮に負けた時は、大釜を通らない
        if (session.skipsPot) session.finish();
      });
    const setRelic = (id: RelicId, on: boolean) => () =>
      change(() => {
        run.relics = on ? [...run.relics, id] : run.relics.filter((x) => x !== id);
        const { course } = session;
        if (on && !course.owned.includes(id)) course.owned.push(id);
        course.equipped = [...new Set(run.relics)];
      });

    return [
      el('h2', { textContent: `今の煮（${run.stew}煮目 ${run.fight}/${run.path.length}戦目）` }),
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
      el('div', {}, '流儀 ', (() => {
        const select = styleSelect('style', run.style);
        select.onchange = () => change(() => (run.style = session.course.style = select.value as StyleId));
        return select;
      })()),
      el('div', {}, ...MAT_IDS.map((k) => el('label', {}, `${t(`mat.${k}`)} `, number(`mat_${k}`, run.mats[k], (n) => change(() => (run.mats[k] = Math.max(0, Math.round(n)))))))),
      el('div', {}, ...MAT_IDS.map((k) => el('label', {}, `上質な${t(`mat.${k}`)} `, number(`fine_${k}`, run.fine[k], (n) => change(() => (run.fine[k] = Math.max(0, Math.round(n)))))))),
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
            el('span', {}, '段 ', number(`lv${i}`, g.lv, (n) => change(() => (g.lv = Math.max(0, Math.round(n)))))),
            button('消す', () => change(() => run.gear.splice(i, 1))),
          ),
        ),
      ),
      el('div', {}, gear, ' ', add),
      el('h2', { textContent: `煮物（${RELIC_SLOTS}つまで）` }),
      ...RELIC_IDS.map((id) => {
        const on = run.relics.includes(id);
        const [name, text] = [t(`relic.${id}`), relicAbout(id, Math.max(1, countOf(run.relics, id)))];
        const full = new Set(run.relics).size >= RELIC_SLOTS;
        const check = el('input', { type: 'checkbox', name: id, checked: on, disabled: !on && full, onchange: setRelic(id, !on) });
        // 重ねた数。効くのは追い煮だけ
        const times = on
          ? number(`count_${id}`, countOf(run.relics, id), (n) => change(() => {
              const count = Math.min(9, Math.max(1, Math.round(n)));
              run.relics = [...run.relics.filter((x) => x !== id), ...Array<RelicId>(count).fill(id)];
              session.course.counts[id] = count;
            }))
          : '';
        return el('div', {}, el('label', {}, check, ` ${name} `, el('small', { textContent: text })), times);
      }),
      el('small', { textContent: '煮の最初に効く物（最大体力、最初の素材や装備）は、次の煮から' }),
    ];
  }

  function render(): void {
    if (panel.hidden) return;
    const top = panel.scrollTop;
    panel.replaceChildren(
      el('button', { className: 'close', textContent: '閉じる', onclick: () => { panel.hidden = true; message = armed = ''; } }),
      ...startSection(),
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
