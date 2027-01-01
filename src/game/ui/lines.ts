/** 印付きの文を、幅に合わせて行に分ける。Phaser を使わないので、テストからも読める */
import { END, NUM, TERM } from '../../i18n/index.ts';

/** 行の頭に来ない文字 */
const TAIL = /^(?:[、。）」！？ー，：；、》』…]| [!?:;])/;
/** 行の終わりに来ない文字 */
const HEAD = /[「（『《¿¡]$/;
/** 間で切らない文字。英単語（アクセント付きも）、ハングル、数や記号の並び。中国語と日本語は、1文字ごとに切れる */
const WORD = '!-~×\\u00a1-\\u024f\\u2010-\\u2026가-힣';
const SOLID = new RegExp(`[${WORD}♡]`);
/** 項目の間の空き（join.items） */
const GAP = '　';

/** 折り返しの途中で切れない、ひとまとまり */
export interface Atom {
  s: string;
  w: number;
  /** 変わる数字 */
  num?: boolean;
  /** 説明のある用語 */
  term?: string;
}
export interface Line {
  atoms: Atom[];
  w: number;
}

const MARKED = new RegExp(`${NUM}([^${END}]*)${END}|${TERM}([\\w.]+):([^${END}]*)${END}|(?:[${WORD}]| (?=[!?:;]))+|[^]`, 'gu');

const atomsOf = (text: string, width: (s: string) => number): Atom[] =>
  [...text.matchAll(MARKED)].map(([all, n, term, word]) => {
    const s = n ?? word ?? all;
    return { s, w: width(s), ...(n !== undefined ? { num: true } : {}), ...(term ? { term } : {}) };
  });

const widthOf = (atoms: readonly Atom[]): number => atoms.reduce((n, a) => n + a.w, 0);
/** a と b の間で切れるか */
const canBreak = (a: Atom, b: Atom): boolean => !(SOLID.test(a.s.at(-1)!) && SOLID.test(b.s[0]!)) && !TAIL.test(b.s) && !HEAD.test(a.s);

/** 折り返した行に分ける。width は、文字の並びの幅を返す */
export function linesOf(text: string, wrap: number, width: (s: string) => number): Line[] {
  const lines: Atom[][] = [];
  for (const row of text.split('\n')) {
    let line: Atom[] = [];
    lines.push(line);
    for (const a of atomsOf(row, width)) {
      const blank = a.s === ' ' || a.s === GAP;
      // 行の終わりの「。」と空白は、はみ出してもよい
      if (line.length && !blank && !TAIL.test(a.s) && widthOf(line) + a.w > wrap) {
        // 並べた項目の途中では切らず、項目ごと次の行へ送る。入らなければ、切れる所を後ろから探す
        let at = line.findLastIndex((x) => x.s === GAP) + 1;
        if (!at || widthOf(line.slice(at)) + a.w > wrap) {
          at = line.length;
          while (at > 0 && !canBreak(line[at - 1]!, line[at] ?? a)) at--;
          // 1行に入らない長い語は、仕方なくここで切る
          if (!at) at = line.length;
        }
        lines.push((line = line.splice(at)));
      }
      if (blank && !line.length && lines.length > 1) continue;
      line.push(a);
    }
  }
  return lines.map((atoms) => {
    // 行の終わりの空白は、中央や右にそろえる時にずれるので除く
    while (atoms.length > 1 && /^[ 　]$/.test(atoms.at(-1)!.s)) atoms.pop();
    return { atoms, w: widthOf(atoms) };
  });
}
