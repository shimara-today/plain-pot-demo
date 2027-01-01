/**
 * 改修の後の確認をまとめて行う。型検査、テスト、ビルド、通しプレイ、一覧画像。
 * 使い方：npm run verify -- [通しプレイの検査の名前…]（なければ全部）
 * 表示は要点だけ。全部の出力は dist-e2e/verify.log。
 */
import { spawn } from 'node:child_process';
import { appendFileSync, mkdirSync, rmSync, writeFileSync } from 'node:fs';

const OUT = 'dist-e2e';
const LOG = `${OUT}/verify.log`;
rmSync(OUT, { recursive: true, force: true });
mkdirSync(OUT);
writeFileSync(LOG, '');

const run = (cmd: string, args: string[], keep: RegExp) =>
  new Promise<boolean>((done) => {
    let all = '';
    const p = spawn(cmd, args, { stdio: ['ignore', 'pipe', 'pipe'] });
    for (const s of [p.stdout, p.stderr]) s.on('data', (d) => (all += d));
    p.on('close', (code) => {
      appendFileSync(LOG, all);
      const lines = all.split('\n').filter((l) => keep.test(l));
      // 失敗した時は、終わりの方も出す
      console.log((code ? [...lines, ...all.trimEnd().split('\n').slice(-30)] : lines).join('\n'));
      done(!code);
    });
  });

const names = process.argv.slice(2);
const KEEP = /error|Tests |FAIL|✓ built/;
// npm run check と同じ内容。互いに依存しない3つは同時に回す
const check = async () =>
  (await run('node', ['tools/texts.ts'], KEEP)) &&
  (await Promise.all(['typecheck', 'test', 'build'].map((name) => run('npm', ['run', name], KEEP)))).every(Boolean);
const ok =
  (await check()) &&
  (await run('node', ['tools/e2e.ts', OUT, ...names], /成功|失敗|Error|未満/));
// 通しプレイが失敗しても、撮れた画像は見たい
await run('node', ['tools/sheet.ts', OUT], /sheets/);
console.log(ok ? '確認は成功。一覧画像を目で見る' : `失敗。詳しくは ${LOG}`);
process.exitCode = ok ? 0 : 1;
