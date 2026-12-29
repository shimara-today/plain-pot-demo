import { globSync, readFileSync } from 'node:fs';

/** 画面に出る可能性のある文字：文章、仮素材の1文字、英数字と記号 */
export function usedChars(): Set<string> {
  const files = [...globSync('src/i18n/**/*.ts'), 'src/assets/manifest.ts'];
  const ascii = Array.from({ length: 95 }, (_, i) => String.fromCharCode(32 + i));
  const text = files.map((f) => readFileSync(f, 'utf8')).join('');
  return new Set([...ascii, ...text].filter((c) => c >= ' '));
}
