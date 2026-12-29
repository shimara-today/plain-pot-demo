import type { Run } from '../../core/types.ts';

/** 途中経過に合う画面 */
export function sceneFor(run: Run): string {
  const names = { battle: 'Battle', camp: 'Camp', road: 'Road', event: 'Road', pot: 'Pot' } as const;
  return names[run.phase];
}
