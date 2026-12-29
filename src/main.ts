import { startGame } from './game/index.ts';
import { t } from './i18n/index.ts';

document.title = t('title');
document.getElementById('rotate')!.textContent = t('rotate');
const game = startGame('game');

// 開発中か、URLに ?debug=1 を付けた時だけ、数値を変える画面を出す
if (import.meta.env.DEV || new URLSearchParams(location.search).get('debug') === '1') {
  const { mountDebug } = await import('./debug/panel.ts');
  mountDebug(game);
}
