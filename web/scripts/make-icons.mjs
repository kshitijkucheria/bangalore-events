// Renders the app icon (a simple calendar glyph) to PNG + SVG with no dependencies.
// Run once with `npm run icons`; the output in public/ is committed.
import { deflateSync, crc32 } from "node:zlib";
import { mkdirSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const out = join(dirname(fileURLToPath(import.meta.url)), "..", "public");
mkdirSync(join(out, "icons"), { recursive: true });

const THEME = [67, 56, 202]; // #4338ca
const ACCENT = [251, 191, 36]; // #fbbf24
const WHITE = [255, 255, 255];

// Shapes in unit coordinates (0..1). Later layers paint over earlier ones.
const roundRect = (x, y, w, h, r) => (px, py) => {
  if (px < x || py < y || px > x + w || py > y + h) return false;
  const cx = Math.min(Math.max(px, x + r), x + w - r);
  const cy = Math.min(Math.max(py, y + r), y + h - r);
  return (px - cx) ** 2 + (py - cy) ** 2 <= r * r;
};

function glyph() {
  const layers = [
    [roundRect(0.27, 0.3, 0.46, 0.44, 0.05), WHITE], // page
    [roundRect(0.27, 0.3, 0.46, 0.11, 0.05), ACCENT], // header (rounded top)
    [roundRect(0.27, 0.36, 0.46, 0.05, 0), ACCENT], // header (square bottom)
    [roundRect(0.355, 0.25, 0.04, 0.11, 0.02), WHITE], // ring
    [roundRect(0.605, 0.25, 0.04, 0.11, 0.02), WHITE], // ring
  ];
  for (let r = 0; r < 2; r++)
    for (let c = 0; c < 3; c++)
      layers.push([roundRect(0.33 + c * 0.125, 0.47 + r * 0.12, 0.09, 0.08, 0.015), THEME]);
  return layers;
}

function render(size, { maskable }) {
  const bg = maskable ? roundRect(0, 0, 1, 1, 0) : roundRect(0.02, 0.02, 0.96, 0.96, 0.22);
  const layers = [[bg, THEME], ...glyph()];
  const SS = 4; // supersampling per axis
  const px = Buffer.alloc(size * size * 4);
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      let r = 0, g = 0, b = 0, a = 0;
      for (let sy = 0; sy < SS; sy++) {
        for (let sx = 0; sx < SS; sx++) {
          const u = (x + (sx + 0.5) / SS) / size;
          const v = (y + (sy + 0.5) / SS) / size;
          for (let i = layers.length - 1; i >= 0; i--) {
            if (layers[i][0](u, v)) {
              const col = layers[i][1];
              r += col[0]; g += col[1]; b += col[2]; a += 255;
              break;
            }
          }
        }
      }
      const n = SS * SS;
      const o = (y * size + x) * 4;
      const cov = a / 255;
      px[o] = cov ? Math.round(r / cov) : 0;
      px[o + 1] = cov ? Math.round(g / cov) : 0;
      px[o + 2] = cov ? Math.round(b / cov) : 0;
      px[o + 3] = Math.round(a / n);
    }
  }
  return encodePng(size, size, px);
}

function chunk(type, data) {
  const len = Buffer.alloc(4);
  len.writeUInt32BE(data.length);
  const td = Buffer.concat([Buffer.from(type, "ascii"), data]);
  const crc = Buffer.alloc(4);
  crc.writeUInt32BE(crc32(td) >>> 0);
  return Buffer.concat([len, td, crc]);
}

function encodePng(w, h, rgba) {
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(w, 0);
  ihdr.writeUInt32BE(h, 4);
  ihdr[8] = 8; // bit depth
  ihdr[9] = 6; // RGBA
  const raw = Buffer.alloc((w * 4 + 1) * h);
  for (let y = 0; y < h; y++) {
    raw[y * (w * 4 + 1)] = 0; // filter: none
    rgba.copy(raw, y * (w * 4 + 1) + 1, y * w * 4, (y + 1) * w * 4);
  }
  return Buffer.concat([
    Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
    chunk("IHDR", ihdr),
    chunk("IDAT", deflateSync(raw, { level: 9 })),
    chunk("IEND", Buffer.alloc(0)),
  ]);
}

const files = [
  ["icons/icon-192.png", 192, false],
  ["icons/icon-512.png", 512, false],
  ["icons/maskable-512.png", 512, true],
  ["apple-touch-icon.png", 180, true],
];
for (const [name, size, maskable] of files) {
  writeFileSync(join(out, name), render(size, { maskable }));
  console.log(`icons: ${name}`);
}

const hex = (c) => "#" + c.map((n) => n.toString(16).padStart(2, "0")).join("");
const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100">
<rect x="2" y="2" width="96" height="96" rx="22" fill="${hex(THEME)}"/>
<rect x="27" y="30" width="46" height="44" rx="5" fill="#fff"/>
<path d="M32 30h36a5 5 0 0 1 5 5v6H27v-6a5 5 0 0 1 5-5z" fill="${hex(ACCENT)}"/>
<rect x="35.5" y="25" width="4" height="11" rx="2" fill="#fff"/>
<rect x="60.5" y="25" width="4" height="11" rx="2" fill="#fff"/>
<g fill="${hex(THEME)}">${[0, 1]
  .flatMap((r) => [0, 1, 2].map((c) => `<rect x="${33 + c * 12.5}" y="${47 + r * 12}" width="9" height="8" rx="1.5"/>`))
  .join("")}</g>
</svg>
`;
writeFileSync(join(out, "favicon.svg"), svg);
console.log("icons: favicon.svg");
