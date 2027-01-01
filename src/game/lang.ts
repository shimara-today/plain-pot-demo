/** 言語を替えて、画面の外の文字（タブの題、縦向きの案内）もそろえる */
import { loadTexts, setLang, t } from '../i18n/index.ts';
import { tagOf, type Lang } from '../i18n/langs.ts';
import { session } from './session.ts';
import { FONT, setLocalFont } from './theme.ts';

/** 見出しと本文の、言語ごとのフォント。英語などの字は latin だけで足りる */
const FILES = { [FONT.display]: 'dela_gothic_one', [FONT.body]: 'zen_kaku_gothic_new' } as const;
const WITH_FONT: readonly Lang[] = ['ja', 'zh_hans', 'zh_hant', 'ko'];
const loaded = new Set<Lang>();

async function loadFonts(lang: Lang): Promise<void> {
  if (!WITH_FONT.includes(lang) || loaded.has(lang)) return;
  await Promise.all(
    Object.entries(FILES).map(async ([name, file]) => {
      document.fonts.add(await new FontFace(`${name} ${lang}`, `url(assets/fonts/${file}_${lang}.woff2)`, { weight: name === FONT.body ? '700' : '400' }).load());
    }),
  );
  loaded.add(lang);
}

/** 選ばれた言語の文章とフォントだけを読む。読めなければ、文章は英語、字は端末のフォントで続ける */
export async function useLang(lang: Lang): Promise<void> {
  const tried = await Promise.allSettled([loadTexts(lang), loadFonts(lang)]);
  for (const x of tried) if (x.status === 'rejected') console.warn(`${lang} を読めない`, x.reason);
  setLang(lang);
  setLocalFont(lang);
  document.documentElement.lang = tagOf(lang);
  document.title = t('title');
  document.getElementById('rotate')!.textContent = t('rotate');
}

/** 選んだ言語に替えて、次からもその言語で開く */
export async function chooseLang(lang: Lang): Promise<void> {
  session.change({ lang });
  await useLang(lang);
}
