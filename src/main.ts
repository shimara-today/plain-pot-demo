import { startGame } from './game/index.ts';
import { useLang } from './game/lang.ts';
import { session } from './game/session.ts';

// まだ選んでいなければ、index.html の2つの言語の文のまま
if (session.settings.lang) useLang(session.settings.lang);
const game = startGame('game');

// 開発中か、URLに ?debug=1 を付けた時だけ、数値を変える画面を出す
if (import.meta.env.DEV || new URLSearchParams(location.search).get('debug') === '1') {
  const { mountDebug } = await import('./debug/panel.ts');
  mountDebug(game);
}
