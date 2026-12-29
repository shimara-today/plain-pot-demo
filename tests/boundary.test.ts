import { globSync, readFileSync } from 'node:fs';
import { expect, test } from 'vitest';

const files = globSync('src/core/**/*.ts');
const banned = [
  /from ['"]phaser/i,
  /import\(/,
  /from ['"][^'"]*\/(game|platform|i18n|assets)\//,
  /\b(window|document|localStorage|navigator)\b/,
  /Math\.random|Date\.now|new Date/,
];

test('core のファイルが見つかる', () => expect(files.length).toBeGreaterThan(8));

test.each(files)('%s は Phaser、画面、保存、Math.random を使わない', (f) => {
  const src = readFileSync(f, 'utf8');
  for (const re of banned) expect(src).not.toMatch(re);
});
