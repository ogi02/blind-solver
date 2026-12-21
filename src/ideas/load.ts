import wordsUrl from './words.txt?url'
import { parseWords, type WordList } from './ideas.ts'

const CACHE = 'words'
let loading: Promise<WordList> | null = null

/** From the cache of an earlier visit, or downloaded and then kept for use without a connection. */
async function fetchWords(): Promise<WordList> {
  // Browsers have no cache on addresses without HTTPS, and can refuse it when the storage is full.
  const cache = await globalThis.caches?.open(CACHE).catch(() => undefined)
  const kept = await cache?.match(wordsUrl).catch(() => undefined)
  if (kept) return parseWords(await kept.text())

  const response = await fetch(wordsUrl)
  if (!response.ok) throw new Error(`Words: ${response.status}`)
  const copy = response.clone()
  const words = parseWords(await response.text())
  if (cache) {
    try {
      // The address changes with the content, so older lists are never used again.
      for (const old of await cache.keys()) await cache.delete(old)
      await cache.put(wordsUrl, copy)
    } catch {
      // The words are here; they are only not kept.
    }
  }
  return words
}

/** The word list is only loaded when somebody needs ideas. */
export function loadWords(): Promise<WordList> {
  loading ??= fetchWords().catch((error: unknown) => {
    loading = null
    throw error
  })
  return loading
}
