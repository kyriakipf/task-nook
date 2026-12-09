// Renders public/icon.svg into the PNG icons the PWA manifest needs.
import sharp from 'sharp'
import { readFileSync } from 'node:fs'

const svg = readFileSync(new URL('../public/icon.svg', import.meta.url))
const out = (f) => new URL(`../public/${f}`, import.meta.url).pathname

for (const [file, size] of [['pwa-192x192.png', 192], ['pwa-512x512.png', 512], ['apple-touch-icon.png', 180]]) {
  await sharp(svg, { density: 512 }).resize(size, size).png().toFile(out(file))
}

// Maskable icon: full-bleed sage background with the artwork inside the safe zone.
const inner = await sharp(svg, { density: 512 }).resize(360, 360).png().toBuffer()
await sharp({ create: { width: 512, height: 512, channels: 4, background: '#7f9d7d' } })
  .composite([{ input: inner, gravity: 'center' }])
  .png()
  .toFile(out('maskable-512x512.png'))

console.log('PWA icons generated')
