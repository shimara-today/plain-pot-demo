/** 通しプレイと一覧画像で使う、ブラウザの場所 */
import { globSync } from 'node:fs';
import { homedir } from 'node:os';
import { join } from 'node:path';

/** 入っている headless shell があれば使う */
export function headlessShell(): { executablePath?: string } {
  const path = globSync(join(homedir(), '.cache/ms-playwright/chromium_headless_shell-*/*/chrome-headless-shell')).at(-1);
  return path ? { executablePath: path } : {};
}
