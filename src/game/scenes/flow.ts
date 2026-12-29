import type { Run } from '../../core/types.ts';
import { session } from '../session.ts';

/** 途中経過に合う画面。最後の周に負けたら、大釜を通らずに成績へ */
export function sceneFor(run: Run): string {
  if (run.phase !== 'pot') return run.phase === 'battle' ? 'Battle' : 'Camp';
  return session.result?.last && !session.result.win ? 'Final' : 'Result';
}
