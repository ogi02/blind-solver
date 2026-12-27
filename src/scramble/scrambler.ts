// Asks the workers for scrambles, one ahead, so that the next one is usually ready.
import type { SingleEvent } from './events.ts'
import type { ScrambleReply, ScrambleRequest } from './scramble.worker.ts'

/** Slow phones need several seconds for the first 4x4 scramble. */
const TIMEOUT = 60_000

type Waiting = { resolve: (scramble: string) => void; reject: (error: Error) => void }

function createClient() {
  let worker: Worker | null = null
  let lastId = 0
  const waiting = new Map<number, Waiting>()

  /** Drops the worker too: cubing.js remembers a failed start, so only a new one can do better. */
  const fail = () => {
    worker?.terminate()
    worker = null
    const failed = [...waiting.values()]
    waiting.clear()
    for (const { reject } of failed) reject(new Error('No scramble'))
  }

  const start = () => {
    const started = new Worker(new URL('./scramble.worker.ts', import.meta.url), { type: 'module' })
    started.addEventListener('error', () => {
      if (started === worker) fail()
    })
    started.addEventListener('message', ({ data }: MessageEvent<ScrambleReply>) => {
      if (data.scramble === null) return fail()
      waiting.get(data.id)?.resolve(data.scramble)
      waiting.delete(data.id)
    })
    return started
  }

  return (event: SingleEvent) =>
    new Promise<string>((resolve, reject) => {
      const id = ++lastId
      waiting.set(id, { resolve, reject })
      worker ??= start()
      worker.postMessage({ id, event } satisfies ScrambleRequest)
      setTimeout(() => {
        if (waiting.has(id)) fail()
      }, TIMEOUT)
    })
}

const small = createClient()
/** On its own, so that nothing waits for the tables that the first 4x4 scramble needs. */
const for4x4 = createClient()

const prepared = new Map<SingleEvent, Promise<string>>()

/** Starts making the next scramble, if that has not happened yet. */
export function prepareScramble(event: SingleEvent): Promise<string> {
  const existing = prepared.get(event)
  if (existing) return existing
  const scramble = (event === '4bld' ? for4x4 : small)(event)
  prepared.set(event, scramble)
  scramble.catch(() => {
    if (prepared.get(event) === scramble) prepared.delete(event)
  })
  return scramble
}

export function nextScramble(event: SingleEvent): Promise<string> {
  const scramble = prepareScramble(event)
  prepared.delete(event)
  return scramble
}
