// Collects the licenses of everything that is part of the app into public/licenses.txt, linked from the About page.
import { execSync } from 'node:child_process'
import { readdirSync, readFileSync, writeFileSync } from 'node:fs'
import path from 'node:path'

/** Build tools whose code or styles end up in the app. */
const SHIPPED = ['tailwindcss', 'vite-plugin-pwa', 'workbox-window', 'workbox-core', 'workbox-precaching', 'workbox-routing', 'workbox-strategies']

const folders = execSync('npm ls --omit=dev --all --parseable', { encoding: 'utf8' }).trim().split(/\r?\n/).slice(1)
folders.push(...SHIPPED.map((name) => path.resolve('node_modules', name)))
const packages = folders.map((folder) => {
  const { name, version, license, homepage } = JSON.parse(readFileSync(path.join(folder, 'package.json'), 'utf8'))
  const files = readdirSync(folder).filter((file) => /^(licen[cs]e|notice)/i.test(file))
  const texts = files.map((file) => readFileSync(path.join(folder, file), 'utf8').trim())
  return [`${name} ${version} (${license})`, homepage, ...texts].filter(Boolean).join('\n\n')
})
const words = readFileSync('src/ideas/licenses.txt', 'utf8').trim()
const line = `\n\n${'-'.repeat(72)}\n`
writeFileSync('public/licenses.txt', `\uFEFFBlind Learner uses these works. Thank you!\n\n${[words, ...[...new Set(packages)].sort()].join(line)}\n`)
console.log(`${packages.length} packages in licenses.txt`)
