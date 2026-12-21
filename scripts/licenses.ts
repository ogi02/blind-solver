// Adds licenses.txt to the build, linked from the About page: the licenses of the packages whose code is in the build.
import { readdirSync, readFileSync } from 'node:fs'
import path from 'node:path'
import type { Plugin, Rolldown } from 'vite'

/** Packages in the build that are not imported as modules: styles, fonts, the service worker, and code copied into cubing.js's files. */
const SHIPPED = [
  '@cubing/lazy-promise',
  'tailwindcss',
  '@fontsource-variable/inter',
  '@fontsource-variable/jetbrains-mono',
  'workbox-core',
  'workbox-precaching',
  'workbox-routing',
  'workbox-strategies',
]

/** Copied into cubing.js's files without its package; the Apache-2.0 text is with dexie. */
const COMLINK = 'Comlink, in @cubing/comlink-everywhere 0.1.3 (Apache-2.0)\n\nhttps://github.com/GoogleChromeLabs/comlink\n\nCopyright 2019 Google LLC'

/** Package folders of the modules in the app and in its workers. */
const folders = new Set(SHIPPED.map((name) => path.resolve('node_modules', name)))

function add(bundle: Rolldown.OutputBundle) {
  for (const output of Object.values(bundle)) {
    if (output.type !== 'chunk') continue
    for (const id of output.moduleIds) {
      const file = id.replace(/^\0/, '').split('?')[0].replaceAll('\\', '/')
      const match = /^(.*\/node_modules\/(?:@[^/]+\/)?[^/]+)\//.exec(file)
      if (match) folders.add(path.resolve(match[1]))
    }
  }
}

function notice(folder: string) {
  const { name, version, license, homepage, repository } = JSON.parse(readFileSync(path.join(folder, 'package.json'), 'utf8'))
  const files = readdirSync(folder).filter((file) => /^(licen[cs]e|notice)/i.test(file))
  const texts = files.map((file) => readFileSync(path.join(folder, file), 'utf8').trim())
  // cubing.js only names its license. This is the text of the same one.
  if (name === 'cubing') texts.push(readFileSync('node_modules/axe-core/LICENSE', 'utf8').trim())
  return [`${name} ${version} (${license})`, homepage ?? repository?.url, ...texts].filter(Boolean).join('\n\n')
}

/** For the worker builds, which are made before the app's own files. */
export function workerLicenses(): Plugin {
  return { name: 'worker-licenses', apply: 'build', generateBundle: (_, bundle) => add(bundle) }
}

/** Collects the packages of the app and writes licenses.txt. */
export function licenses(): Plugin {
  return {
    name: 'licenses',
    apply: 'build',
    generateBundle(_, bundle) {
      add(bundle)
      const packages = [...folders].map(notice)
      packages.push(readFileSync('scripts/cs0x7f-license.txt', 'utf8').trim(), COMLINK)
      const line = `\n\n${'-'.repeat(72)}\n`
      const source = `\uFEFFBlind Learner uses these works. Thank you!\n\n${[...new Set(packages)].sort().join(line)}\n`
      this.emitFile({ type: 'asset', fileName: 'licenses.txt', source })
    },
  }
}
