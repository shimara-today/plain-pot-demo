/** 絵の説明書（public/guide/）を、画面いっぱいに重ねて出す。itch.io の枠の中では別のタブを開けないことがあるので、ここで見せる */
import { session } from '../game/session.ts';
import { C, css, FONT, family } from '../game/theme.ts';
import { t } from '../i18n/index.ts';
import { el, shield } from './form.ts';

/** 開く。閉じる関数を返す。説明書は日本語と英語だけなので、ほかの言語では英語を見せる */
export function openManual(): () => void {
  const panel = el('div', { id: 'manual' });
  panel.style.cssText = `position:fixed;inset:0;z-index:11;display:flex;flex-direction:column;background:${css(C.deep)}`;
  const close = (): void => panel.remove();
  const button = el('button', { textContent: t('custom.close'), onclick: close });
  button.style.cssText = `flex:none;min-height:44px;border:0;cursor:pointer;background:${css(C.gold)};color:${css(C.dark)};font:700 18px/1.5 ${family(FONT.body)}`;
  const page = el('iframe', { src: `guide/index.html#${session.settings.lang === 'ja' ? 'ja' : 'en'}`, title: t('manual') });
  page.style.cssText = 'flex:1;width:100%;border:0';
  const onKey = (e: KeyboardEvent): void => {
    if (e.key === 'Escape') close();
  };
  panel.addEventListener('keydown', onKey);
  // 説明書の中を押した後は、キーが中のページに届く
  page.onload = () => page.contentWindow?.addEventListener('keydown', onKey);
  shield(panel);
  panel.append(button, page);
  document.body.append(panel);
  button.focus();
  return close;
}
