// Renders the app icons into public/. Run with `npm run icons` after changing the logo.
// Large icons (192, 512, maskable, apple-touch) come from the illustration in
// scripts/assets/logo-source.jpg; small ones (favicon, monochrome) from the "masked grid"
// mark in src/shell/logo-mark.json, which the sidebar logo also draws.
import { readFile, writeFile } from 'node:fs/promises'
import { fileURLToPath } from 'node:url'
import sharp from 'sharp'

const ACCENT = '#99F6E4'
const INK = '#0E1116'
const out = (name) => fileURLToPath(new URL(`../public/${name}`, import.meta.url))
const source = fileURLToPath(new URL('./assets/logo-source.jpg', import.meta.url))
const mark = JSON.parse(await readFile(new URL('../src/shell/logo-mark.json', import.meta.url), 'utf8'))

// --- Mark -------------------------------------------------------------------

const markShapes = (color) =>
  mark.rects
    .map(([x, y, w, h, rx]) => `<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="${rx}" fill="${color}"/>`)
    .join('') + `<path fill="${color}" d="${mark.path}"/>`
const markSvg = (content) =>
  `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${mark.size} ${mark.size}">${content}</svg>`
const favicon = markSvg(
  `<rect width="${mark.size}" height="${mark.size}" rx="${mark.tileRadius}" fill="${ACCENT}"/>${markShapes(INK)}`,
)
const half = mark.size / 2
const monochrome = markSvg(
  `<g transform="translate(${half} ${half}) scale(0.8) translate(${-half} ${-half})">${markShapes('#FFFFFF')}</g>`,
)

// --- Illustration -----------------------------------------------------------

const { data: rgb, info } = await sharp(source).removeAlpha().raw().toBuffer({ resolveWithObject: true })
const { width, height } = info
const pixels = width * height
const at = (i, c) => rgb[i * 3 + c]
const nearWhite = (i) => at(i, 0) >= 240 && at(i, 1) >= 240 && at(i, 2) >= 240

// Flood-fill the near-white page from the corners: that is the transparent outside.
// The white inside the ring is not reached, so it stays opaque.
const outside = new Uint8Array(pixels)
const stack = [0, width - 1, pixels - width, pixels - 1]
while (stack.length) {
  const i = stack.pop()
  if (outside[i] || !nearWhite(i)) continue
  outside[i] = 1
  const x = i % width
  if (x > 0) stack.push(i - 1)
  if (x < width - 1) stack.push(i + 1)
  if (i >= width) stack.push(i - width)
  if (i < pixels - width) stack.push(i + width)
}

// Pull the edge in by a few source pixels, so the light anti-aliasing fringe of the
// JPEG never shows as a white halo on dark backgrounds.
const ERODE = 3
const inside = new Uint8Array(pixels)
for (let y = 0; y < height; y++) {
  for (let x = 0; x < width; x++) {
    let keep = !outside[y * width + x]
    for (let dy = -ERODE; keep && dy <= ERODE; dy++) {
      for (let dx = -ERODE; keep && dx <= ERODE; dx++) {
        const nx = x + dx
        const ny = y + dy
        if (nx >= 0 && ny >= 0 && nx < width && ny < height && outside[ny * width + nx]) keep = false
      }
    }
    inside[y * width + x] = keep ? 1 : 0
  }
}

// Bounding box of ring plus hair. Only clearly coloured pixels count, so faint
// specks on the page (such as a generator watermark) do not widen it.
let left = width
let right = 0
let top = height
let bottom = 0
for (let i = 0; i < pixels; i++) {
  if (!inside[i] || Math.min(at(i, 0), at(i, 1), at(i, 2)) >= 200) continue
  const x = i % width
  const y = (i - x) / width
  left = Math.min(left, x)
  right = Math.max(right, x)
  top = Math.min(top, y)
  bottom = Math.max(bottom, y)
}
const cx = (left + right + 1) / 2
const cy = (top + bottom + 1) / 2
const side = Math.max(right - left + 1, bottom - top + 1)

// Farthest content pixel from the centre, for the maskable safe zone.
let reach = 0
for (let i = 0; i < pixels; i++) {
  if (!inside[i]) continue
  const x = i % width
  const y = (i - x) / width
  if (x < left || x > right || y < top || y > bottom) continue
  reach = Math.max(reach, Math.hypot(x + 0.5 - cx, y + 0.5 - cy))
}

const rgba = Buffer.alloc(pixels * 4)
for (let i = 0; i < pixels; i++) {
  rgba[i * 4] = at(i, 0)
  rgba[i * 4 + 1] = at(i, 1)
  rgba[i * 4 + 2] = at(i, 2)
  const x = i % width
  const y = (i - x) / width
  rgba[i * 4 + 3] = inside[i] && x >= left && x <= right && y >= top && y <= bottom ? 255 : 0
}

// The illustration cut out at a square of `span` source pixels around the centre,
// at `size` pixels, transparent outside with a ~1px feathered edge.
async function cutout(span, size) {
  const pad = Math.ceil(span)
  const extended = await sharp(rgba, { raw: { width, height, channels: 4 } })
    .extend({ top: pad, bottom: pad, left: pad, right: pad, background: { r: 0, g: 0, b: 0, alpha: 0 } })
    .raw()
    .toBuffer()
  const s = Math.round(span)
  const resized = await sharp(extended, { raw: { width: width + 2 * pad, height: height + 2 * pad, channels: 4 } })
    .extract({ left: Math.round(cx - s / 2) + pad, top: Math.round(cy - s / 2) + pad, width: s, height: s })
    .resize(size, size, { kernel: 'lanczos3' })
    .raw()
    .toBuffer()
  const alpha = await sharp(resized, { raw: { width: size, height: size, channels: 4 } })
    .extractChannel(3)
    .blur(0.6)
    .raw()
    .toBuffer()
  for (let i = 0; i < size * size; i++) resized[i * 4 + 3] = alpha[i]
  return sharp(resized, { raw: { width: size, height: size, channels: 4 } })
}

const transparent = async (padding, size, name) =>
  (await cutout(side * (1 + 2 * padding), size)).png({ compressionLevel: 9, palette: true, colours: 256, dither: 1, effort: 10 }).toFile(out(name))
const onWhite = async (span, size, name) =>
  (await cutout(span, size)).flatten({ background: '#FFFFFF' }).png({ compressionLevel: 9, palette: true, colours: 256, dither: 1, effort: 10 }).toFile(out(name))

await Promise.all([
  writeFile(out('favicon.svg'), `${favicon}\n`),
  sharp(Buffer.from(monochrome), { density: 1152 })
    .resize(512, 512)
    .png({ compressionLevel: 9 })
    .toFile(out('icon-monochrome-512.png')),
  transparent(0.04, 192, 'icon-192.png'),
  transparent(0.04, 512, 'icon-512.png'),
  // Launchers may crop to the central circle of radius 40%: keep every content pixel,
  // hair included, within 200 of 256.
  onWhite((reach * 512) / 200, 512, 'icon-maskable-512.png'),
  // iOS rounds the corners itself; a little more room than the transparent icons.
  onWhite(side * 1.16, 180, 'apple-touch-icon.png'),
])
console.log(`content box ${left},${top}–${right},${bottom} (side ${side}), reach ${reach.toFixed(1)}`)
