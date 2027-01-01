/** ログを、画面に出す行にする。文は印付きなので、rich() で描く */
import { partsOf, type LogAct, type LogEntry, type LogFoe, type LogMat } from '../../core/log.ts';
import { MAT_IDS, type MatId } from '../../core/types.ts';
import { t, tr } from '../../i18n/index.ts';
import { brewAbout, enemyName, joinItems, matName, stewName } from './words.ts';

export interface LogRow {
  /** head は区切りの見出し、sub は敵の番など、前の行の続き */
  kind: 'head' | 'row' | 'sub';
  text: string;
  /** 何ターン目か */
  n?: number;
  tone?: 'good' | 'bad';
}

/** 1区切りの行。最初の行は見出し */
export interface LogBlock {
  stew: number;
  rows: LogRow[];
}

const gear = (k: string): string => t(`gear.${k}` as 'gear.sword');
/** 文の中に並べる。印は残す */
const listOf = (list: readonly string[]): string => (list.length ? list.reduce((a, b) => tr('join.slash', { a, b })) : '');
const noted = (text: string, notes: (string | false | undefined)[]): string => {
  const list = notes.filter((x): x is string => !!x);
  return list.length ? tr('log.note', { text, note: listOf(list) }) : text;
};
const foeName = ({ k, no }: LogFoe): string => `${enemyName(k)}${no ?? ''}`;
const mats = (list: readonly LogMat[]): string => listOf(list.map((m) => matName(m.mat, m.trait) + times(m.n)));
const hpBy = (n: number): string => (n ? tr(n > 0 ? 'plus.heal' : 'log.hurt', { n: Math.abs(n) }) : '');

function actText(x: LogAct): string {
  switch (x.a) {
    case 'use':
      return noted(x.jar ? tr('log.fromJar', { jar: gear(x.jar), name: gear(x.k) }) : gear(x.k), [!!x.weak && tr('weakened', { n: x.weak })]);
    case 'hit':
      return noted(tr('log.hit', { name: foeName(x.foe), n: x.n }), [x.guarded > 0 && tr('log.guarded', { n: x.guarded }), x.kill && t('planKill')]);
    case 'block':
      return tr('plus.block', { n: x.n });
    case 'thornsUp':
      return tr('plus.thorns', { n: x.n });
    case 'heal':
      return tr('plus.heal', { n: x.n });
    case 'revive':
      return tr('log.revive', { n: x.n });
    case 'broke':
      return tr('log.broke', { name: gear(x.k) });
    case 'usedUp':
      return tr('log.usedUp', { name: gear(x.k) });
    case 'bite':
      return tr('log.bite', { name: gear(x.k) });
    case 'attack':
      return tr('keywordLine', { name: foeName(x.foe), about: noted(tr('attack', { v: x.n }), [x.blocked > 0 && tr('log.blocked', { n: x.blocked })]) });
    case 'guard':
      return tr('keywordLine', { name: foeName(x.foe), about: tr('guard', { v: x.n }) });
    case 'threaten':
      return tr('keywordLine', { name: foeName(x.foe), about: tr('threatenOf', { v: x.n }) });
    case 'charge':
      return tr('keywordLine', { name: foeName(x.foe), about: t('charge') });
    case 'enrage':
      return tr('log.enrage', { name: foeName(x.foe) });
    case 'thorns':
      return noted(tr('log.thorns', { name: foeName(x.foe), n: x.n }), [x.kill && t('planKill')]);
  }
}

const items = (list: readonly string[]): string => joinItems(list.filter(Boolean));
const row = (...list: string[]): LogRow => ({ kind: 'row', text: items(list) });
const oddJar = (): string => tr('foundRelic', { name: t('gear.oddJar') });

function rowsOf(e: LogEntry): LogRow[] {
  switch (e.t) {
    case 'stew': {
      const relics = [...new Set(e.relics)].map((id) => t(`relic.${id}`) + times(e.relics.filter((x) => x === id).length));
      if (e.style) relics.unshift(t(`style.${e.style}`));
      return [
        { kind: 'head', text: tr('log.start', { stew: stewName(e.stew) }) },
        row(tr('hpOf', { hp: e.hp, max: e.max })),
        row(tr('keywordLine', { name: t('tune.gearTitle'), about: listOf(e.gear.map(gear)) })),
        ...(relics.length ? [row(tr('keywordLine', { name: t('relic'), about: listOf(relics) }))] : []),
      ];
    }
    case 'fight': {
      const foes = listOf(e.foes.map((f) => enemyName(f.k, f.strong)));
      return [{ kind: 'head', text: placeText(e, foes) }];
    }
    case 'event':
      return [{ kind: 'head', text: placeText(e, t(`event.${e.event}`)) }];
    case 'turn':
      return [
        { kind: 'row', n: e.n, text: items(e.hero.map(actText)) },
        ...(e.foes.length ? [{ kind: 'sub' as const, text: items([...e.foes.map(actText), tr('log.left', { n: e.hp })]) }] : []),
      ];
    case 'win':
      return [{ ...row(t('log.win'), e.got.length ? tr('gotMats', { list: mats(e.got) }) : '', hpBy(e.heal), ...e.relics.map((id) => tr('foundRelic', { name: t(`relic.${id}`) })), e.jar ? oddJar() : ''), tone: 'good' }];
    case 'lose':
      return [{ ...row(t('log.lose')), tone: 'bad' }];
    case 'repair':
    case 'mix':
      return [row(tr(e.t === 'mix' ? 'log.mix' : 'log.repair', { mats: mats(e.mats), name: gear(e.k), n: e.lv + 1 }), e.great ? t('great') : '', hpBy(e.heal))];
    case 'reforge':
      return [row(tr('log.reforge', { mats: mats(e.mats), from: gear(e.from), name: gear(e.k) }), hpBy(e.heal))];
    case 'craft':
      return [row(tr('log.craft', { mats: mats(e.mats), name: gear(e.k) }), e.old ? tr('log.discard', { name: gear(e.old) }) : '', hpBy(e.heal))];
    case 'drink':
      return [row(tr('log.drink', { mats: mats(e.mats) }), brewAbout(e.plus))];
    case 'stuff':
      return [row(tr('log.stuff', { name: gear(e.k), jar: gear(e.jar) }))];
    case 'jar':
      return [row(e.old ? tr('log.takeJar', { name: gear(e.old) }) : t('log.leaveJar'), hpBy(e.heal))];
    case 'discard':
      return [row(tr('log.discard', { name: gear(e.k) }), hpBy(e.heal))];
    case 'choice': {
      const what =
        e.option === 'hammer' ? tr('log.hammer', { name: gear(e.k!) })
        : e.option === 'drink' ? t('log.spring')
        : e.option === 'taste' ? t('log.taste')
        : e.option === 'pass' ? t('log.pass')
        : e.paid.length ? tr('log.paid', { mats: mats(e.paid) })
        : '';
      return [row(what, e.got.length ? tr('gotMats', { list: mats(e.got) }) : '', e.jar ? oddJar() : '', hpBy(e.hp))];
    }
    case 'relic':
      return [row(tr(e.on ? 'log.on' : 'log.off', { name: t(`relic.${e.id}`) }))];
    case 'style':
      return [row(tr(e.on ? 'log.on' : 'log.off', { name: t(`style.${e.id}`) }))];
    case 'pot': {
      const put = MAT_IDS.filter((k) => e.mats[k]).map((mat: MatId) => ({ mat, n: e.mats[mat] }));
      return [
        row(put.length ? tr('log.pot', { mats: mats(put) }) : t('log.potEmpty')),
        { ...row(e.relic ? tr('doneCraft', { name: t(`relic.${e.relic}`) }) : t('potNothing'), e.bonusHp ? tr('hpUp', { n: e.bonusHp }) : ''), ...(e.relic ? { tone: 'good' as const } : {}) },
      ];
    }
    case 'title':
      return [{ ...row(tr('log.title', { name: t(`honor.${e.id}`) })), tone: 'good' }];
  }
}

const times = (n: number): string => (n > 1 ? t('times', { n }) : '');
const placeText = (e: { stew: number; fight: number; all: number }, what: string): string => {
  const at = tr('join.items', { a: stewName(e.stew), b: t('fightOf', { n: e.fight, all: e.all }) });
  return what ? tr('keywordLine', { name: at, about: what }) : at;
};

export const logBlocks = (log: readonly LogEntry[]): LogBlock[] => partsOf(log).map(({ stew, entries }) => ({ stew, rows: entries.flatMap(rowsOf) }));

/** 1ページに size 行まで入るように分ける。high は、その行が使う行数。途中で分けたページには、見出しをもう一度出す */
export function logPages(blocks: readonly LogBlock[], size: number, high: (r: LogRow) => number): LogBlock[] {
  return blocks.flatMap(({ stew, rows }) => {
    const out: LogBlock[] = [];
    let left = 0;
    let head: LogRow | null = null;
    for (const r of rows) {
      const h = high(r);
      if (!out.length || h > left) {
        const more: LogRow[] = out.length && head && r.kind !== 'head' ? [{ ...head, text: tr('log.more', { head: head.text }) }] : [];
        out.push({ stew, rows: more });
        left = size - more.reduce((n, x) => n + high(x), 0);
      }
      if (r.kind === 'head') head = r;
      out.at(-1)!.rows.push(r);
      left -= h;
    }
    return out;
  });
}
