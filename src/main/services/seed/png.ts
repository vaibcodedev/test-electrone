/**
 * Small PNG pictures made in code for the test data sets: a mock «screenshot» (header bar, accent block, cards) in
 * one of a few palettes. No image files in the repository and no network. Plain Node (zlib), so the scripts can use
 * it too.
 */
import { crc32, deflateSync } from 'zlib'

type Rgb = [number, number, number]

const PALETTES: [Rgb, Rgb, Rgb][] = [
  [
    [15, 17, 21],
    [212, 245, 66],
    [42, 45, 51]
  ],
  [
    [246, 244, 239],
    [31, 111, 235],
    [217, 212, 199]
  ],
  [
    [17, 24, 39],
    [244, 114, 182],
    [55, 65, 81]
  ],
  [
    [250, 250, 250],
    [22, 163, 74],
    [229, 231, 235]
  ],
  [
    [28, 25, 23],
    [245, 158, 11],
    [68, 64, 60]
  ],
  [
    [238, 242, 255],
    [99, 102, 241],
    [199, 210, 254]
  ]
]

function chunk(type: string, data: Buffer): Buffer {
  const len = Buffer.alloc(4)
  len.writeUInt32BE(data.length)
  const body = Buffer.concat([Buffer.from(type, 'ascii'), data])
  const crc = Buffer.alloc(4)
  crc.writeUInt32BE(crc32(body) >>> 0)
  return Buffer.concat([len, body, crc])
}

/** Which colour a pixel of the mock layout takes (relative coordinates 0..1). */
function pick(x: number, y: number, [bg, accent, muted]: [Rgb, Rgb, Rgb], seed: number): Rgb {
  if (y > 0.04 && y < 0.1 && x > 0.03 && x < 0.97) return muted
  if (y > 0.16 && y < 0.25 && x > 0.05 && x < 0.05 + 0.3 + (seed % 3) * 0.1) return accent
  const cols = 2 + (seed % 3)
  const cw = 0.9 / cols
  if (y > 0.32 && y < 0.62 && x > 0.05 && x < 0.95 && (x - 0.05) % cw < cw - 0.03) return muted
  if (y > 0.7 && y < 0.78 && x > 0.05 && x < 0.22) return accent
  if (y > 0.84 && y < 0.95 && x > 0.05 && x < 0.95) return muted
  return bg
}

/** An RGB PNG of `width` × `height`; the same seed gives the same picture. */
export function mockPng(seed: number, width = 240, height = 160): Uint8Array<ArrayBuffer> {
  const palette = PALETTES[Math.abs(seed) % PALETTES.length]
  const row = width * 3 + 1
  const raw = Buffer.alloc(row * height)
  for (let y = 0; y < height; y++) {
    raw[y * row] = 0 // filter: none
    for (let x = 0; x < width; x++) {
      const [r, g, b] = pick(x / width, y / height, palette, seed)
      const o = y * row + 1 + x * 3
      raw[o] = r
      raw[o + 1] = g
      raw[o + 2] = b
    }
  }
  const header = Buffer.alloc(13)
  header.writeUInt32BE(width, 0)
  header.writeUInt32BE(height, 4)
  header[8] = 8 // bit depth
  header[9] = 2 // colour type: RGB
  const png = Buffer.concat([
    Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
    chunk('IHDR', header),
    chunk('IDAT', deflateSync(raw)),
    chunk('IEND', Buffer.alloc(0))
  ])
  return new Uint8Array(png)
}
