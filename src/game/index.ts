import Phaser from 'phaser';
import { Battle } from './scenes/Battle.ts';
import { Boot } from './scenes/Boot.ts';
import { Camp } from './scenes/Camp.ts';
import { Carry } from './scenes/Carry.ts';
import { Credits } from './scenes/Credits.ts';
import { Final } from './scenes/Final.ts';
import { Language } from './scenes/Language.ts';
import { Pot } from './scenes/Pot.ts';
import { Records } from './scenes/Records.ts';
import { Relics } from './scenes/Relics.ts';
import { Result } from './scenes/Result.ts';
import { Road } from './scenes/Road.ts';
import { Settings } from './scenes/Settings.ts';
import { Style } from './scenes/Style.ts';
import { Title } from './scenes/Title.ts';
import { Titles } from './scenes/Titles.ts';
import { C, H, W } from './theme.ts';

export function startGame(parent: string): Phaser.Game {
  return new Phaser.Game({
    type: Phaser.AUTO,
    backgroundColor: C.deep,
    banner: false,
    // 16×16の絵を半端な倍率で出しても、粒の形を残す（WebGLだけ）
    render: { smoothPixelArt: true },
    scale: { parent, mode: Phaser.Scale.FIT, autoCenter: Phaser.Scale.CENTER_BOTH, width: W, height: H },
    scene: [Boot, Language, Title, Style, Battle, Camp, Pot, Result, Carry, Final, Relics, Road, Settings, Titles, Records, Credits],
  });
}
