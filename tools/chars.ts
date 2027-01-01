import { readFileSync } from 'node:fs';
import { LANG_NAMES } from '../src/i18n/index.ts';
import { readTexts } from './textsCsv.ts';

/** 画面に出る可能性のある文字：文章、仮素材の1文字、英数字と記号。♡はフォントにないので図形で描く（ui/rich.ts） */
export function usedChars(): Set<string> {
  const ascii = Array.from({ length: 95 }, (_, i) => String.fromCharCode(32 + i));
  const text = readTexts().map((r) => r.ja + r.en).join('') + readFileSync('src/assets/manifest.ts', 'utf8') + Object.values(LANG_NAMES).join('');
  return new Set([...ascii, ...text].filter((c) => c >= ' ' && c !== '♡'));
}
