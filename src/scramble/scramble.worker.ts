// Must not import anything directly: cubing.js starts its own worker, which shares files with this one.
// If shared code ended up in this file, that worker would load it, answer these messages too, and start another.
import type { SingleEvent } from './events.ts'

export type ScrambleReply = { id: number; scramble: string } | { id: number; scramble: null }
/** A scramble for an event, or one that sets up these moves on a 3x3 (the alg trainer). */
export type ScrambleRequest = { event: SingleEvent } | { setup: string }

self.addEventListener('message', async ({ data: { id, ...request } }: MessageEvent<{ id: number } & ScrambleRequest>) => {
  let reply: ScrambleReply
  try {
    const { makeScramble, makeSetupScramble } = await import('./make.ts')
    reply = { id, scramble: await ('setup' in request ? makeSetupScramble(request.setup) : makeScramble(request.event)) }
  } catch (error) {
    console.error('Making a scramble failed', error)
    reply = { id, scramble: null }
  }
  self.postMessage(reply)
})
