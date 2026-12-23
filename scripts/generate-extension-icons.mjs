import fs from 'node:fs';
import path from 'node:path';
import zlib from 'node:zlib';

const CRC_TABLE = new Uint32Array(256);
for (let n = 0; n < 256; n++) {
  let c = n;
  for (let k = 0; k < 8; k++) {
    c = (c & 1) ? (0xedb88320 ^ (c >>> 1)) : (c >>> 1);
  }
  CRC_TABLE[n] = c >>> 0;
}

function crc32(buf) {
  let c = 0xffffffff;
  for (let i = 0; i < buf.length; i++) {
    c = CRC_TABLE[(c ^ buf[i]) & 0xff] ^ (c >>> 8);
  }
  return (c ^ 0xffffffff) >>> 0;
}

function makeChunk(type, data) {
  const typeBuf = Buffer.from(type, 'ascii');
  const lenBuf = Buffer.alloc(4);
  lenBuf.writeUInt32BE(data.length, 0);
  const crcBuf = Buffer.alloc(4);
  const combined = Buffer.concat([typeBuf, data]);
  crcBuf.writeUInt32BE(crc32(combined), 0);
  return Buffer.concat([lenBuf, combined, crcBuf]);
}

function lerp(a, b, t) {
  return a + (b - a) * t;
}

function insideRoundedRect(x, y, w, h, r) {
  const cx = Math.max(r, Math.min(w - r, x));
  const cy = Math.max(r, Math.min(h - r, y));
  const dx = x - cx;
  const dy = y - cy;
  return dx * dx + dy * dy <= r * r;
}

function distToSegment(px, py, x1, y1, x2, y2) {
  const dx = x2 - x1;
  const dy = y2 - y1;
  const lenSq = dx * dx + dy * dy;
  if (lenSq === 0) return Math.hypot(px - x1, py - y1);
  const t = Math.max(0, Math.min(1, ((px - x1) * dx + (py - y1) * dy) / lenSq));
  return Math.hypot(px - (x1 + t * dx), py - (y1 + t * dy));
}

function renderTaskForgeIcon(size) {
  const raw = Buffer.alloc(size * (1 + size * 4));
  const r = size * 0.24;

  // Stylized split-color forge hammer / checkmark mark normalized [0..1]
  const headTop = 0.25;
  const headBottom = 0.43;
  const headLeft = 0.22;
  const headRight = 0.78;
  const handleLeft = 0.43;
  const handleRight = 0.57;
  const handleBottom = 0.79;

  for (let y = 0; y < size; y++) {
    const rowStart = y * (1 + size * 4);
    raw[rowStart] = 0; // PNG filter: None
    const ny = (y + 0.5) / size;

    for (let x = 0; x < size; x++) {
      const px = rowStart + 1 + x * 4;
      const nx = (x + 0.5) / size;

      if (!insideRoundedRect(x + 0.5, y + 0.5, size, size, r)) {
        raw[px] = 0;
        raw[px + 1] = 0;
        raw[px + 2] = 0;
        raw[px + 3] = 0;
        continue;
      }

      // Deep dark-slate / ocean gradient background matching TaskForge branding
      const diag = (nx + ny) * 0.5;
      let cr = Math.round(lerp(15, 2, diag));
      let cg = Math.round(lerp(23, 62, diag));
      let cb = Math.round(lerp(42, 118, diag));

      // Subtle top glossy highlight
      if (ny < 0.48) {
        const gloss = (0.48 - ny) * 0.22;
        cr = Math.min(255, Math.round(cr + 255 * gloss * 0.4));
        cg = Math.min(255, Math.round(cg + 255 * gloss * 0.6));
        cb = Math.min(255, Math.round(cb + 255 * gloss * 0.8));
      }

      // Draw crisp rounded T-hammer silhouette (left side vibrant cyan, right side vibrant amber)
      const inHead =
        nx >= headLeft &&
        nx <= headRight &&
        ny >= headTop &&
        ny <= headBottom;
      const inHandle =
        nx >= handleLeft &&
        nx <= handleRight &&
        ny >= headBottom - 0.02 &&
        ny <= handleBottom;

      if (inHead || inHandle) {
        if (nx < 0.5) {
          // Left half: vibrant electric cyan
          cr = 34;
          cg = 211;
          cb = 238;
        } else {
          // Right half: vibrant amber-gold
          cr = 251;
          cg = 191;
          cb = 36;
        }
      }

      // Crisp dark divider check stroke in center for instant legibility
      const d1 = distToSegment(nx, ny, 0.34, 0.34, 0.46, 0.44);
      const d2 = distToSegment(nx, ny, 0.46, 0.44, 0.67, 0.29);
      const stroke = Math.max(0.032, 0.7 / size);
      if (d1 <= stroke || d2 <= stroke) {
        cr = 255;
        cg = 255;
        cb = 255;
      }

      raw[px] = cr;
      raw[px + 1] = cg;
      raw[px + 2] = cb;
      raw[px + 3] = 255;
    }
  }

  const signature = Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]);
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(size, 0);
  ihdr.writeUInt32BE(size, 4);
  ihdr[8] = 8; // bit depth
  ihdr[9] = 6; // RGBA
  ihdr[10] = 0; // compression
  ihdr[11] = 0; // filter
  ihdr[12] = 0; // interlace

  const idat = zlib.deflateSync(raw);
  return Buffer.concat([
    signature,
    makeChunk('IHDR', ihdr),
    makeChunk('IDAT', idat),
    makeChunk('IEND', Buffer.alloc(0)),
  ]);
}

const outDir = path.join(process.cwd(), 'extension', 'icons');
fs.mkdirSync(outDir, { recursive: true });

for (const size of [16, 48, 128]) {
  const png = renderTaskForgeIcon(size);
  const filePath = path.join(outDir, `icon-${size}.png`);
  fs.writeFileSync(filePath, png);
  console.log(`Generated ${filePath} (${png.length} bytes)`);
}
