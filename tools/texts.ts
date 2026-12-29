/** 監修用の文章の一覧を docs/TEXTS.md に書き出す */
import { writeFileSync } from 'node:fs';
import { textsDoc } from './textsDoc.ts';

writeFileSync('docs/TEXTS.md', textsDoc());
console.log('docs/TEXTS.md を作りました');
