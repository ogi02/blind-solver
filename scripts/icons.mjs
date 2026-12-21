// Renders the app icons into public/. Run with `npm run icons` after changing the mark.
import { writeFile } from 'node:fs/promises'
import { fileURLToPath } from 'node:url'
import sharp from 'sharp'

const ACCENT = '#99F6E4'
const INK = '#0E1116'
const out = (name) => new URL(`../public/${name}`, import.meta.url)

// "BL" drawn as strokes on a 512 grid, so rendering needs no installed font.
const mark = (color, scale = 1) =>
  `<g transform="translate(256 256) scale(${scale}) translate(-256 -256)" fill="none" stroke="${color}" stroke-width="44" stroke-linejoin="round" stroke-linecap="round">` +
  '<path d="M118 164V348H180A48 48 0 0 0 180 252H118H172A44 44 0 0 0 172 164Z"/>' +
  '<path d="M296 164V348H394"/></g>'

const svg = (content) =>
  `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 512 512">${content}</svg>`
const tile = (radius, scale) =>
  svg(`<rect width="512" height="512" rx="${radius}" fill="${ACCENT}"/>${mark(INK, scale)}`)

const png = (source, size, name) =>
  sharp(Buffer.from(source), { density: 144 }).resize(size, size).png({ compressionLevel: 9 }).toFile(fileURLToPath(out(name)))

await Promise.all([
  writeFile(out('favicon.svg'), `${tile(112)}\n`),
  png(tile(112), 192, 'icon-192.png'),
  png(tile(112), 512, 'icon-512.png'),
  // Launchers may crop to the central 80% circle, so the mark is smaller there.
  png(tile(0, 0.8), 512, 'icon-maskable-512.png'),
  png(svg(mark('#FFFFFF', 0.8)), 512, 'icon-monochrome-512.png'),
  // iOS rounds the corners itself.
  png(tile(0), 180, 'apple-touch-icon.png'),
])
