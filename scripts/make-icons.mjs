/**
 * Generates the PWA icon set without external dependencies.
 * Run: npm run icons
 */
import { deflateSync } from 'node:zlib';
import { mkdirSync, writeFileSync } from 'node:fs';

const BG = [8, 9, 11];
const RED = [225, 6, 0];
const WHITE = [242, 244, 247];

const crcTable = Array.from({ length: 256 }, (_, n) => {
  let c = n;
  for (let k = 0; k < 8; k += 1) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
  return c >>> 0;
});

function crc32(buffer) {
  let crc = 0xffffffff;
  for (const byte of buffer) crc = crcTable[(crc ^ byte) & 0xff] ^ (crc >>> 8);
  return (crc ^ 0xffffffff) >>> 0;
}

function chunk(type, data) {
  const length = Buffer.alloc(4);
  length.writeUInt32BE(data.length, 0);
  const typeBuffer = Buffer.from(type, 'ascii');
  const crc = Buffer.alloc(4);
  crc.writeUInt32BE(crc32(Buffer.concat([typeBuffer, data])), 0);
  return Buffer.concat([length, typeBuffer, data, crc]);
}

function encodePng(size, pixel) {
  const stride = size * 4 + 1;
  const raw = Buffer.alloc(stride * size);
  for (let y = 0; y < size; y += 1) {
    raw[y * stride] = 0;
    for (let x = 0; x < size; x += 1) {
      const [r, g, b, a = 255] = pixel(x, y);
      const offset = y * stride + 1 + x * 4;
      raw[offset] = r;
      raw[offset + 1] = g;
      raw[offset + 2] = b;
      raw[offset + 3] = a;
    }
  }
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(size, 0);
  ihdr.writeUInt32BE(size, 4);
  ihdr[8] = 8;
  ihdr[9] = 6;
  return Buffer.concat([
    Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
    chunk('IHDR', ihdr),
    chunk('IDAT', deflateSync(raw, { level: 9 })),
    chunk('IEND', Buffer.alloc(0)),
  ]);
}

/** Pit-board mark: red pit wall slats plus three white timing bars. */
function mark(size, inset) {
  const pad = Math.round(size * inset);
  const inner = size - pad * 2;
  const slatWidth = inner * 0.18;
  const slatX = pad + inner * 0.2;
  const bars = [
    { y: 0.34, h: 0.09, w: 0.52 },
    { y: 0.48, h: 0.09, w: 0.4 },
    { y: 0.62, h: 0.09, w: 0.28 },
  ];
  return (x, y) => {
    if (x >= slatX && x < slatX + slatWidth && y >= pad + inner * 0.22 && y < pad + inner * 0.78) {
      return RED;
    }
    const barX = slatX + slatWidth + inner * 0.1;
    for (const bar of bars) {
      const barY = pad + inner * bar.y;
      if (y >= barY && y < barY + inner * bar.h && x >= barX && x < barX + inner * bar.w) {
        return WHITE;
      }
    }
    return BG;
  };
}

mkdirSync('public/icons', { recursive: true });

const outputs = [
  ['public/icons/icon-192.png', 192, 0.04],
  ['public/icons/icon-512.png', 512, 0.04],
  ['public/icons/icon-maskable-512.png', 512, 0.14],
  ['public/icons/apple-touch-icon.png', 180, 0.06],
];

for (const [path, size, inset] of outputs) {
  writeFileSync(path, encodePng(size, mark(size, inset)));
  console.log('wrote', path);
}
