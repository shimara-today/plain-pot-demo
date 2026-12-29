import { startGame } from './game/index.ts';
import { t } from './i18n/index.ts';

document.title = t.title;
document.getElementById('rotate')!.textContent = t.rotate;
startGame('game');
