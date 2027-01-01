/** カスタムゲームの画面。設定画面の歯車から開く。遊ぶ人に見えるので、文章はCSVに置く */
import { session } from '../game/session.ts';
import { t } from '../i18n/index.ts';
import { el, FORM_CSS, shield, tuneForm } from './form.ts';

/** 開く。閉じる関数を返す。onStart は、新しいコースを始めた時に呼ぶ */
export function openCustom(onStart: () => void): () => void {
  let message = '';
  let armed = false;
  const style = el('style', { textContent: FORM_CSS });
  const panel = el('div', { id: 'custom', className: 'tune-panel' });
  panel.style.inset = '0';
  shield(panel);
  const close = (): void => {
    panel.remove();
    style.remove();
  };
  const start = (): void => {
    if (armed) {
      close();
      session.startCustom();
      onStart();
      return;
    }
    armed = true;
    render();
  };
  function render(): void {
    const top = panel.scrollTop;
    const startButton = () => el('button', { className: 'start', textContent: t(armed ? 'custom.sure' : 'custom.start'), onclick: start });
    panel.replaceChildren(
      el('button', { className: 'close', textContent: t('custom.close'), onclick: close }),
      el('h2', { textContent: t('custom.title') }),
      el('div', { textContent: t('custom.note') }),
      startButton(),
      ...tuneForm({
        tune: session.custom,
        message,
        render,
        say: (m) => (message = m),
        change: (next) => {
          session.saveCustom(next);
          armed = false;
          render();
        },
      }),
      startButton(),
    );
    panel.scrollTop = top;
  }
  document.head.append(style);
  document.body.append(panel);
  render();
  return close;
}
