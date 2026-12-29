import type { Run } from '../../core/types.ts';

/** 途中経過に合う画面 */
export const sceneFor = (run: Run): string => ({ battle: 'Battle', camp: 'Camp', pot: 'Result' })[run.phase];
