/** ドット絵を作るための、小さな画用紙と、PNGの書き出し */
import { deflateSync, crc32 } from 'node:zlib';

/** 2つの色を混ぜる。t が 0 なら a、1 なら b */
export function mix(a: number, b: number, t: number): number {
  const at = (shift: number) => Math.round(((a >> shift) & 255) * (1 - t) + ((b >> shift) & 255) * t) << shift;
  return at(16) | at(8) | at(0);
}

/** 1マスに1色を置く画用紙。0 のマスは透明。はみ出した所は無視する */
export class Grid {
  readonly w: number;
  readonly h: number;
  readonly px: Uint32Array;
  constructor(w: number, h: number, color = 0) {
    this.w = w;
    this.h = h;
    this.px = new Uint32Array(w * h).fill(color);
  }
  dot(x: number, y: number, color: number): void {
    if (x >= 0 && y >= 0 && x < this.w && y < this.h) this.px[y * this.w + x] = color;
  }
  rect(x: number, y: number, w: number, h: number, color: number): void {
    for (let j = y; j < y + h; j++) for (let i = x; i < x + w; i++) this.dot(i, j, color);
  }
  /** 行ごとに、左端と右端を決めて塗る */
  rows(y: number, h: number, span: (i: number) => readonly [from: number, to: number], color: number): void {
    for (let i = 0; i < h; i++) {
      const [from, to] = span(i);
      for (let x = Math.round(from); x <= Math.round(to); x++) this.dot(x, y + i, color);
    }
  }
  disc(cx: number, cy: number, rx: number, ry: number, color: number): void {
    for (let y = Math.floor(cy - ry); y <= cy + ry; y++) for (let x = Math.floor(cx - rx); x <= cx + rx; x++) if (((x - cx) / rx) ** 2 + ((y - cy) / ry) ** 2 <= 1) this.dot(x, y, color);
  }
}

/** PNGにする。0 のマスは透明になる */
export function png({ w, h, px }: Grid): Buffer {
  const raw = Buffer.alloc((w * 4 + 1) * h);
  for (let y = 0; y < h; y++)
    for (let x = 0; x < w; x++) {
      const color = px[y * w + x]!;
      if (color) raw.writeUInt32BE(color * 256 + 255, y * (w * 4 + 1) + 1 + x * 4);
    }
  const chunk = (type: string, data: Buffer) => {
    const body = Buffer.concat([Buffer.from(type, 'latin1'), data]);
    const out = Buffer.alloc(body.length + 8);
    out.writeUInt32BE(data.length, 0);
    body.copy(out, 4);
    out.writeUInt32BE(crc32(body), body.length + 4);
    return out;
  };
  const head = Buffer.alloc(13);
  head.writeUInt32BE(w, 0);
  head.writeUInt32BE(h, 4);
  head.set([8, 6, 0, 0, 0], 8);
  return Buffer.concat([Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]), chunk('IHDR', head), chunk('IDAT', deflateSync(raw, { level: 9 })), chunk('IEND', Buffer.alloc(0))]);
}
