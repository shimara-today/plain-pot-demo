import type { Run } from '../../core/types.ts';

/** 途中経過に合う画面 */
export function sceneFor(run: Run): string {
  return run.phase === 'battle' ? 'Battle' : run.phase === 'camp' ? 'Camp' : 'Pot';
}
