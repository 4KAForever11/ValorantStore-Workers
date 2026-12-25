/**
 * 生成 Chrome / Edge 浏览器插件的 16/32/48/128 PNG 图标（零外部依赖，4x 超采样抗锯齿）。
 */
import fs from "node:fs";
import path from "node:path";
import zlib from "node:zlib";
import { fileURLToPath } from "node:url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const OUT_DIR = path.resolve(__dirname, "..", "extension", "icons");
fs.mkdirSync(OUT_DIR, { recursive: true });

function crc32(buf) {
  let c = 0xffffffff;
  for (let i = 0; i < buf.length; i++) {
    c ^= buf[i];
    for (let k = 0; k < 8; k++) c = (c >>> 1) ^ (0xedb88320 & -(c & 1));
  }
  return (c ^ 0xffffffff) >>> 0;
}

function makeChunk(type, data) {
  const len = Buffer.alloc(4);
  len.writeUInt32BE(data.length, 0);
  const t = Buffer.from(type, "ascii");
  const crcBuf = Buffer.alloc(4);
  crcBuf.writeUInt32BE(crc32(Buffer.concat([t, data])), 0);
  return Buffer.concat([len, t, data, crcBuf]);
}

function encodePNG(width, height, rgba) {
  const raw = Buffer.alloc((width * 4 + 1) * height);
  for (let y = 0; y < height; y++) {
    raw[y * (width * 4 + 1)] = 0;
    rgba.copy(raw, y * (width * 4 + 1) + 1, y * width * 4, (y + 1) * width * 4);
  }
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(width, 0);
  ihdr.writeUInt32BE(height, 4);
  ihdr[8] = 8; // bit depth
  ihdr[9] = 6; // RGBA
  const idat = zlib.deflateSync(raw, { level: 9 });
  return Buffer.concat([
    Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]),
    makeChunk("IHDR", ihdr),
    makeChunk("IDAT", idat),
    makeChunk("IEND", Buffer.alloc(0)),
  ]);
}

function pointInPoly(x, y, poly) {
  let inside = false;
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
    const [xi, yi] = poly[i];
    const [xj, yj] = poly[j];
    const intersect = (yi > y) !== (yj > y) && x < ((xj - xi) * (y - yi)) / (yj - yi + 1e-12) + xi;
    if (intersect) inside = !inside;
  }
  return inside;
}

function renderIcon(size) {
  const rgba = Buffer.alloc(size * size * 4);
  const ss = 4; // 4x4 supersampling

  const outer = [
    [0.04, 0.04],
    [0.77, 0.04],
    [0.96, 0.23],
    [0.96, 0.96],
    [0.23, 0.96],
    [0.04, 0.77],
  ];
  const inner = [
    [0.105, 0.105],
    [0.745, 0.105],
    [0.895, 0.255],
    [0.895, 0.895],
    [0.255, 0.895],
    [0.105, 0.745],
  ];
  // 战术几何 V 徽标（左刃骨白 + 右刃瓦红）
  const vLeft = [
    [0.21, 0.26],
    [0.37, 0.26],
    [0.54, 0.65],
    [0.44, 0.77],
  ];
  const vRight = [
    [0.64, 0.26],
    [0.79, 0.26],
    [0.61, 0.65],
    [0.54, 0.49],
  ];
  // 右上切角红色战术点缀
  const notch = [
    [0.81, 0.04],
    [0.96, 0.04],
    [0.96, 0.19],
  ];

  for (let py = 0; py < size; py++) {
    for (let px = 0; px < size; px++) {
      let r = 0;
      let g = 0;
      let b = 0;
      let a = 0;
      for (let sy = 0; sy < ss; sy++) {
        for (let sx = 0; sx < ss; sx++) {
          const u = (px + (sx + 0.5) / ss) / size;
          const v = (py + (sy + 0.5) / ss) / size;
          let cr = 0;
          let cg = 0;
          let cb = 0;
          let ca = 0;
          if (pointInPoly(u, v, outer)) {
            if (pointInPoly(u, v, inner)) {
              cr = 10;
              cg = 15;
              cb = 20;
              ca = 255;
              if (u + v < 0.75) {
                cr += 10;
                cg += 4;
                cb += 6;
              }
            } else {
              cr = 255;
              cg = 70;
              cb = 85;
              ca = 255;
            }
            if (pointInPoly(u, v, vLeft)) {
              cr = 236;
              cg = 232;
              cb = 225;
              ca = 255;
            } else if (pointInPoly(u, v, vRight)) {
              cr = 255;
              cg = 70;
              cb = 85;
              ca = 255;
            }
          } else if (pointInPoly(u, v, notch)) {
            cr = 255;
            cg = 70;
            cb = 85;
            ca = 220;
          }
          r += cr * (ca / 255);
          g += cg * (ca / 255);
          b += cb * (ca / 255);
          a += ca;
        }
      }
      const samples = ss * ss;
      const outA = Math.round(a / samples);
      const idx = (py * size + px) * 4;
      if (outA > 0) {
        const norm = a / 255;
        rgba[idx] = Math.min(255, Math.round(r / norm));
        rgba[idx + 1] = Math.min(255, Math.round(g / norm));
        rgba[idx + 2] = Math.min(255, Math.round(b / norm));
        rgba[idx + 3] = outA;
      }
    }
  }
  return encodePNG(size, size, rgba);
}

for (const sz of [16, 32, 48, 128]) {
  const file = path.join(OUT_DIR, `icon${sz}.png`);
  fs.writeFileSync(file, renderIcon(sz));
  console.log(`Generated ${file}`);
}
