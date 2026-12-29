import Phaser from 'phaser';
import { Battle } from './scenes/Battle.ts';
import { Boot } from './scenes/Boot.ts';
import { Camp } from './scenes/Camp.ts';
import { Final } from './scenes/Final.ts';
import { Relics } from './scenes/Relics.ts';
import { Result } from './scenes/Result.ts';
import { Title } from './scenes/Title.ts';
import { C, H, W } from './theme.ts';

export function startGame(parent: string): Phaser.Game {
  return new Phaser.Game({
    type: Phaser.AUTO,
    backgroundColor: C.deep,
    banner: false,
    scale: { parent, mode: Phaser.Scale.FIT, autoCenter: Phaser.Scale.CENTER_BOTH, width: W, height: H },
    scene: [Boot, Title, Battle, Camp, Result, Final, Relics],
  });
}
