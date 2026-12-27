// Must not import anything directly: cubing.js starts its own worker, which shares files with this one.
// If shared code ended up in this file, that worker would load it, answer these messages too, and start another.
import type { SingleEvent } from './events.ts'

export type ScrambleReply = { id: number; scramble: string } | { id: number; scramble: null }
export type ScrambleRequest = { id: number; event: SingleEvent }

self.addEventListener('message', async ({ data: { id, event } }: MessageEvent<ScrambleRequest>) => {
  let reply: ScrambleReply
  try {
    const { makeScramble } = await import('./make.ts')
    reply = { id, scramble: await makeScramble(event) }
  } catch (error) {
    console.error('Making a scramble failed', error)
    reply = { id, scramble: null }
  }
  self.postMessage(reply)
})
