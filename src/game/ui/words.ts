/** 文章の部品。Phaser を使わないので、テストからも読める */
import type { EnemyId } from '../../core/data/enemies.ts';
import { isExtra } from '../../core/data/extra.ts';
import { PLUS_KEYS, type MatId, type Plus, type TraitId } from '../../core/types.ts';
import { t, tr } from '../../i18n/index.ts';

/** 「煮会2」「無限煮会4」 */
export const stewName = (n: number): string => t(isExtra(n) ? 'stewExtra' : 'stewOf', { n });
/** 上の帯と2行のボタンのための、短い呼び名（英語の「Endless 4」）。使い分けは docs/TERMS.md */
export const stewShort = (n: number): string => t(isExtra(n) ? 'stewExtra.short' : 'stewOf', { n });

/** 「癒しの牙」 */
export const matName = (mat: MatId, trait?: TraitId): string => (trait ? t('matName', { trait: t(`trait.${trait}`), mat: t(`mat.${mat}`) }) : t(`mat.${mat}`));

/** 「剣か盾」のように、どれかを並べる。印は残す */
export const joinSlash = (list: readonly string[]): string => (list.length ? list.reduce((a, b) => tr('join.slash', { a, b })) : '');

/** 横に並べる */
export const joinItems = (list: readonly string[]): string => list.reduce((a, b) => (a ? tr('join.items', { a, b }) : b), '');

/** 煮汁の効果 */
export const brewAbout = (plus: Plus): string => joinItems(PLUS_KEYS.filter((k) => plus[k]).map((k) => tr(`brew.${k}`, { n: plus[k]! })));

/** 敵の名前。強敵なら「強敵・オオカミ」 */
export const enemyName = (k: EnemyId, strong = false): string => (strong ? t('strongName', { name: t(`enemy.${k}`) }) : t(`enemy.${k}`));
