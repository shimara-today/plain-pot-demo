/** 文章のCSVから src/i18n/texts.gen.ts を作る */
import { generateTexts } from './textsCsv.ts';

generateTexts();
console.log('src/i18n/texts.gen.ts を作りました');
