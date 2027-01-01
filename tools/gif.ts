/** 動くGIFの書き出し。前のコマから変わった所だけを書いて、小さくする */

/** 5ビットずつにまとめた色の番号 */
const bin = (r: number, g: number, b: number): number => ((r >> 3) << 10) | ((g >> 3) << 5) | (b >> 3);

/** よく出る色から255色を選ぶ。似た色ばかりにならないよう、近い色は飛ばす */
function paletteOf(frames: readonly Uint8Array[]): number[][] {
  const sum = new Map<number, [n: number, r: number, g: number, b: number]>();
  for (const f of frames)
    for (let i = 0; i < f.length; i += 4) {
      const k = bin(f[i]!, f[i + 1]!, f[i + 2]!);
      let s = sum.get(k);
      if (!s) sum.set(k, (s = [0, 0, 0, 0]));
      s[0]++;
      for (let c = 0; c < 3; c++) s[c + 1]! += f[i + c]!;
    }
  const all = [...sum.values()].sort((a, b) => b[0] - a[0]).map(([n, r, g, b]) => [r, g, b].map((v) => Math.round(v / n)));
  const out: number[][] = [];
  for (const gap of [20, 8, 0])
    for (const c of all) {
      if (out.length >= 255) return out;
      if (out.every((o) => Math.hypot(o[0]! - c[0]!, o[1]! - c[1]!, o[2]! - c[2]!) > gap)) out.push(c);
    }
  return out;
}

/** GIFのLZW。番号は8ビット */
export function lzw(pixels: Uint8Array): Buffer {
  const [CLEAR, END] = [256, 257];
  const out: number[] = [];
  let [hold, bits, size, next] = [0, 0, 9, 258];
  let table = new Map<number, number>();
  const put = (code: number) => {
    hold |= code << bits;
    for (bits += size; bits >= 8; bits -= 8, hold >>>= 8) out.push(hold & 255);
  };
  put(CLEAR);
  let now = pixels[0]!;
  for (let i = 1; i < pixels.length; i++) {
    const key = now * 256 + pixels[i]!;
    const found = table.get(key);
    if (found !== undefined) {
      now = found;
      continue;
    }
    put(now);
    if (next < 4096) {
      if (next === 1 << size) size++;
      table.set(key, next++);
    } else {
      put(CLEAR);
      table = new Map();
      [size, next] = [9, 258];
    }
    now = pixels[i]!;
  }
  put(now);
  if (next === 1 << size && size < 12) size++;
  put(END);
  if (bits) out.push(hold & 255);
  return Buffer.from(out);
}

/** frames は RGBA の並び。delays は、それぞれを見せる長さ（100分の1秒） */
export function gif(w: number, h: number, frames: readonly Uint8Array[], delays: readonly number[]): Buffer {
  const palette = paletteOf(frames);
  /** 前のコマと同じ、という印 */
  const SAME = 255;
  const near = new Map<number, number>();
  const indexOf = (r: number, g: number, b: number): number => {
    const k = bin(r, g, b);
    let at = near.get(k);
    if (at === undefined) {
      let best = Infinity;
      palette.forEach((c, i) => {
        const d = (c[0]! - r) ** 2 + (c[1]! - g) ** 2 + (c[2]! - b) ** 2;
        if (d < best) [best, at] = [d, i];
      });
      near.set(k, at!);
    }
    return at!;
  };
  const u16 = (n: number) => [n & 255, n >> 8];
  const colors = Buffer.alloc(768);
  palette.forEach((c, i) => colors.set(c, i * 3));
  const parts: Buffer[] = [
    Buffer.from('GIF89a', 'latin1'),
    Buffer.from([...u16(w), ...u16(h), 0xf7, 0, 0]),
    colors,
    // ずっと繰り返す
    Buffer.from([0x21, 0xff, 11, ...Buffer.from('NETSCAPE2.0', 'latin1'), 3, 1, 0, 0, 0]),
  ];
  let before: Uint8Array | null = null;
  frames.forEach((f, n) => {
    const now = new Uint8Array(w * h);
    for (let i = 0; i < now.length; i++) now[i] = indexOf(f[i * 4]!, f[i * 4 + 1]!, f[i * 4 + 2]!);
    // 変わった所を囲む四角だけを書く
    let [left, top, right, bottom] = before ? [w, h, 0, 0] : [0, 0, w - 1, h - 1];
    if (before)
      for (let i = 0; i < now.length; i++)
        if (now[i] !== before[i]) {
          const [x, y] = [i % w, Math.floor(i / w)];
          [left, top, right, bottom] = [Math.min(left, x), Math.min(top, y), Math.max(right, x), Math.max(bottom, y)];
        }
    if (right < left || bottom < top) [left, top, right, bottom] = [0, 0, 0, 0];
    const [pw, ph] = [right - left + 1, bottom - top + 1];
    const part = new Uint8Array(pw * ph);
    for (let y = 0; y < ph; y++)
      for (let x = 0; x < pw; x++) {
        const i = (top + y) * w + left + x;
        part[y * pw + x] = before && before[i] === now[i] ? SAME : now[i]!;
      }
    const data = lzw(part);
    parts.push(Buffer.from([0x21, 0xf9, 4, 0x05, ...u16(delays[n]!), SAME, 0, 0x2c, ...u16(left), ...u16(top), ...u16(pw), ...u16(ph), 0, 8]));
    for (let i = 0; i < data.length; i += 255) parts.push(Buffer.from([Math.min(255, data.length - i)]), data.subarray(i, i + 255));
    parts.push(Buffer.from([0]));
    before = now;
  });
  return Buffer.concat([...parts, Buffer.from([0x3b])]);
}
