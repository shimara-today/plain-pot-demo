import { expect, test } from 'vitest';
import { lzw } from '../tools/gif.ts';

/** 決まりどおりに読み戻す */
function read(data: Buffer): number[] {
  const out: number[] = [];
  let [hold, bits, at, size] = [0, 0, 0, 9];
  let table: number[][] = [];
  let last: number[] | null = null;
  for (;;) {
    while (bits < size) {
      hold |= data[at++]! << bits;
      bits += 8;
    }
    const code = hold & ((1 << size) - 1);
    hold >>>= size;
    bits -= size;
    if (code === 257) return out;
    if (code === 256) {
      table = Array.from({ length: 258 }, (_, i) => [i]);
      size = 9;
      last = null;
      continue;
    }
    const now: number[] = table[code] ?? [...last!, last![0]!];
    if (last && table.length < 4096) table.push([...last, now[0]!]);
    if (table.length === 1 << size && size < 12) size++;
    out.push(...now);
    last = now;
  }
}

test('GIFの圧縮は、読み戻すと元と同じ', () => {
  let r = 1;
  const noise = (n: number, of: number) => Uint8Array.from({ length: n }, () => (r = (r * 48271) % 2147483647) % of);
  for (const px of [new Uint8Array(1), new Uint8Array(5000).fill(7), noise(300, 256), noise(20000, 4), noise(60000, 200)]) expect(read(lzw(px))).toEqual([...px]);
});
