import { startGame } from './game/index.ts';

const game = startGame('game');

// 開発中か、URLに ?debug=1 を付けた時だけ、数値を変える画面を出す
if (import.meta.env.DEV || new URLSearchParams(location.search).get('debug') === '1') {
  const { mountDebug } = await import('./debug/panel.ts');
  mountDebug(game);
}
