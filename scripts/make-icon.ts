// App icon: the week ring glyph, rendered to PNG with only node:zlib (no image library).
// Usage: tsx scripts/make-icon.ts  -> public/icon-512.png, public/icon-192.png
import { deflateSync, crc32 } from 'node:zlib';
import { writeFileSync } from 'node:fs';

const COLOURS: [number, number, number][] = [[0x20, 0x67, 0xa4], [0xef, 0x74, 0x24], [0xe1, 0x7c, 0xab], [0xb3, 0xac, 0x9c]];
// 22 blocks like CHI 2026: a plausible week. 0-2 = top topics, 3 = other, 4 = break, 5 = open.
const PLAN = [0, 1, 0, 2, 4, 0, 3, 1, 0, 4, 2, 0, 1, 3, 0, 4, 2, 1, 0, 5, 2, 0];
const BG: [number, number, number] = [0xff, 0xfd, 0xf8];

function pixel(x: number, y: number, size: number): [number, number, number] {
  const c = size / 2, dx = x - c, dy = y - c, r = Math.hypot(dx, dy) / size;
  if (r < 0.2 || r > 0.44) return BG;
  let a = Math.atan2(dx, -dy); if (a < 0) a += Math.PI * 2;  // 0 at 12 o'clock, clockwise
  const n = PLAN.length, seg = (a / (Math.PI * 2)) * n, i = Math.floor(seg), f = seg - i;
  if (f < 0.06 || f > 0.94) return BG;                          // gaps between blocks
  const k = PLAN[i];
  if (k <= 3) return COLOURS[k];
  if (k === 4) return [0xe9, 0xe4, 0xd8];                       // break: soft fill
  return r < 0.215 || r > 0.425 ? [0x9a, 0x9a, 0x9a] : BG;     // open: outline only
}

function png(size: number): Buffer {
  const SS = 4, rows: Buffer[] = [];
  for (let y = 0; y < size; y++) {
    const row = Buffer.alloc(1 + size * 3);
    for (let x = 0; x < size; x++) {
      let r = 0, g = 0, b = 0;
      for (let sy = 0; sy < SS; sy++) for (let sx = 0; sx < SS; sx++) {
        const p = pixel(x + (sx + 0.5) / SS, y + (sy + 0.5) / SS, size); r += p[0]; g += p[1]; b += p[2];
      }
      row.set([r / 16, g / 16, b / 16].map(Math.round), 1 + x * 3);
    }
    rows.push(row);
  }
  const chunk = (type: string, data: Buffer) => {
    const len = Buffer.alloc(4); len.writeUInt32BE(data.length);
    const td = Buffer.concat([Buffer.from(type), data]);
    const crc = Buffer.alloc(4); crc.writeUInt32BE(crc32(td));
    return Buffer.concat([len, td, crc]);
  };
  const ihdr = Buffer.alloc(13); ihdr.writeUInt32BE(size, 0); ihdr.writeUInt32BE(size, 4); ihdr.set([8, 2, 0, 0, 0], 8); // 8-bit RGB
  return Buffer.concat([Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]), chunk('IHDR', ihdr), chunk('IDAT', deflateSync(Buffer.concat(rows))), chunk('IEND', Buffer.alloc(0))]);
}

for (const s of [512, 192]) { writeFileSync(`public/icon-${s}.png`, png(s)); console.log(`public/icon-${s}.png`); }
