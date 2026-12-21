import wordsUrl from './words.txt?url'
import { parseWords, type WordList } from './ideas.ts'

const CACHE = 'words'
let loading: Promise<WordList> | null = null

/** Throws for anything else, such as the login page of a hotel network, which also arrives as a success. */
async function read(response: Response): Promise<WordList> {
  const list = response.ok ? parseWords(await response.text()) : null
  if (!list || list.words.length < 1000 || !list.nouns.length) throw new Error('Not the word list')
  return list
}

/** From the cache of an earlier visit, or downloaded and then kept for use without a connection. */
async function fetchWords(): Promise<WordList> {
  // Browsers have no cache on addresses without HTTPS, and can refuse it when the storage is full.
  const cache = await globalThis.caches?.open(CACHE).catch(() => undefined)
  const kept = await cache?.match(wordsUrl).catch(() => undefined)
  if (kept) {
    try {
      return await read(kept)
    } catch {
      await cache?.delete(wordsUrl)
    }
  }

  let copy: Response
  let words: WordList
  try {
    const response = await fetch(wordsUrl)
    copy = response.clone()
    words = await read(response)
  } catch (error) {
    // Offline after an update of the app: the list of the version before is as good.
    const [older] = (await cache?.matchAll().catch(() => [])) ?? []
    if (older) return read(older)
    throw error
  }
  if (cache) {
    try {
      // The address changes with the content, so older lists are not needed any more.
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
