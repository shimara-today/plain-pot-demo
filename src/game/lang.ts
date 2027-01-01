/** 言語を替えて、画面の外の文字（タブの題、縦向きの案内）もそろえる */
import { setLang, t, type Lang } from '../i18n/index.ts';

export function useLang(lang: Lang): void {
  setLang(lang);
  document.documentElement.lang = lang;
  document.title = t('title');
  document.getElementById('rotate')!.textContent = t('rotate');
}
