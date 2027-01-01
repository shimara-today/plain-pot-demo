/** クレジットに出す物。絵と音は manifest.ts の記録から集めるので、素材を足せば自動で載る */
import { ASSETS, SOUNDS, type Asset } from './manifest.ts';

export const AUTHOR = 'shimara-today';

export interface Work {
  kind: 'font' | 'engine';
  name: string;
  author: string;
  license: string;
  /** ライセンスの全文。public/assets/ からの相対パス */
  file: string;
}
export const WORKS: readonly Work[] = [
  { kind: 'font', name: 'Dela Gothic One', author: 'The Dela Gothic Project Authors', license: 'SIL Open Font License 1.1', file: 'fonts/dela_gothic_one_license.txt' },
  { kind: 'font', name: 'Zen Kaku Gothic New', author: 'The Zen Kaku Gothic Project Authors', license: 'SIL Open Font License 1.1', file: 'fonts/zen_kaku_gothic_new_license.txt' },
  { kind: 'font', name: 'Noto Sans SC / TC / KR', author: 'Adobe', license: 'SIL Open Font License 1.1', file: 'fonts/noto_sans_sc_license.txt' },
  { kind: 'engine', name: 'Phaser', author: 'Richard Davey, Phaser Studio Inc.', license: 'MIT License', file: 'licenses/phaser.txt' },
];

export interface Source extends Pick<Asset, 'author' | 'license' | 'origin'> {
  art: boolean;
  sound: boolean;
}
/** 絵と音の入手元。作者とライセンスが同じ物は1つにまとめる */
export function sourcesOf(art: readonly Asset<string>[] = ASSETS, sounds: readonly Asset<string>[] = SOUNDS): Source[] {
  const found = new Map<string, Source>();
  for (const a of [...art, ...sounds]) {
    const key = [a.author, a.license, a.origin].join('\n');
    const s = found.get(key) ?? { author: a.author, license: a.license, origin: a.origin, art: false, sound: false };
    s[art.includes(a) ? 'art' : 'sound'] = true;
    found.set(key, s);
  }
  return [...found.values()];
}
