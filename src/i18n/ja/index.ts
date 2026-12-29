import { rules } from './rules.ts';
import { story } from './story.ts';
import { terms } from './terms.ts';
import { ui } from './ui.ts';

/** 種類ごとの文章。一覧（docs/TEXTS.md）もこの区分で出す */
export const JA_PARTS = { terms, rules, ui, story };
export const ja = { ...terms, ...rules, ...ui, ...story };
