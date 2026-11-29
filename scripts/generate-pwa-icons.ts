/**
 * Pure Node.js PNG icon generator (zero external dependencies, uses node:zlib).
 * Generates crisp T'au Tactical Command emblem icons for PWA & iOS apple-touch-icon:
 *   - public/icon-192.png (192x192)
 *   - public/icon-512.png (512x512)
 *   - public/apple-touch-icon.png (180x180)
 */
import { writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { deflateSync } from 'node:zlib';

const CRC_TABLE = new Uint32Array(256);
for (let n = 0; n < 256; n++) {
  let c = n;
  for (let k = 0; k < 8; k++) {
    c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
  }
  CRC_TABLE[n] = c >>> 0;
}

function crc32(buf: Uint8Array): number {
  let c = 0xffffffff;
  for (let i = 0; i < buf.length; i++) {
    c = CRC_TABLE[(c ^ buf[i]) & 0xff] ^ (c >>> 8);
  }
  return (c ^ 0xffffffff) >>> 0;
}

function pngChunk(type: string, data: Uint8Array): Buffer {
  const typeBytes = Buffer.from(type, 'ascii');
  const lenBuf = Buffer.alloc(4);
  lenBuf.writeUInt32BE(data.length, 0);
  const crcInput = Buffer.concat([typeBytes, data]);
  const crcBuf = Buffer.alloc(4);
  crcBuf.writeUInt32BE(crc32(crcInput), 0);
  return Buffer.concat([lenBuf, typeBytes, data, crcBuf]);
}

function encodeRgbaPng(width: number, height: number, rgba: Uint8Array): Buffer {
  const signature = Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]);
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(width, 0);
  ihdr.writeUInt32BE(height, 4);
  ihdr[8] = 8; // bit depth
  ihdr[9] = 6; // RGBA
  ihdr[10] = 0;
  ihdr[11] = 0;
  ihdr[12] = 0;

  const stride = width * 4;
  const raw = Buffer.alloc((stride + 1) * height);
  for (let y = 0; y < height; y++) {
    raw[y * (stride + 1)] = 0; // filter None
    raw.set(rgba.subarray(y * stride, (y + 1) * stride), y * (stride + 1) + 1);
  }
  const idat = deflateSync(raw, { level: 9 });
  return Buffer.concat([
    signature,
    pngChunk('IHDR', ihdr),
    pngChunk('IDAT', idat),
    pngChunk('IEND', Buffer.alloc(0)),
  ]);
}

function renderTauEmblem(size: number): Buffer {
  const rgba = new Uint8Array(size * size * 4);
  const cx = size / 2;
  const cy = size / 2;
  const outerR = size * 0.37;
  const ringThick = size * 0.055;
  const innerDotR = size * 0.115;
  const stemHalfW = size * 0.036;

  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const dx = x - cx;
      const dy = y - cy;
      const dist = Math.hypot(dx, dy);

      // Default dark gothic background #0B0E14
      let r = 11;
      let g = 14;
      let b = 20;

      // Subtle inner dark slate disc
      if (dist <= outerR + ringThick * 1.4) {
        r = 18;
        g = 23;
        b = 34;
      }

      // Outer tactical gold ring (#D4AF37)
      const onRing = Math.abs(dist - outerR) <= ringThick / 2;
      if (onRing) {
        r = 212;
        g = 175;
        b = 55;
      }

      // Top-right cyan tactical arc (#38BDF8)
      if (dx >= 0 && dy <= 0 && dist >= size * 0.17 && dist <= outerR - ringThick * 0.45) {
        r = 56;
        g = 189;
        b = 248;
      }

      // Center gold emblem circle
      if (dist <= innerDotR) {
        r = 212;
        g = 175;
        b = 55;
      }

      // Bottom vertical gold stem
      if (Math.abs(dx) <= stemHalfW && dy >= innerDotR * 0.7 && dy <= outerR) {
        r = 212;
        g = 175;
        b = 55;
      }

      const idx = (y * size + x) * 4;
      rgba[idx] = r;
      rgba[idx + 1] = g;
      rgba[idx + 2] = b;
      rgba[idx + 3] = 255;
    }
  }
  return encodeRgbaPng(size, size, rgba);
}

const publicDir = resolve(process.cwd(), 'public');
const targets = [
  { file: 'icon-192.png', size: 192 },
  { file: 'icon-512.png', size: 512 },
  { file: 'apple-touch-icon.png', size: 180 },
];

for (const t of targets) {
  const png = renderTauEmblem(t.size);
  writeFileSync(join(publicDir, t.file), png);
  console.log(`[pwa-icons] Generated public/${t.file} (${png.length} bytes)`);
}
