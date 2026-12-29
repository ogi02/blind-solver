import { useEffect, useState } from 'react'

const FONT = '500 22px "JetBrains Mono"'
/** With another font it is still readable, so a slow connection does not hide it for longer. */
const WAIT_FOR_FONT = 2000

/** Whether the text can be measured: a font that arrives later would change how much fits. */
export function useFontReady() {
  // Old browsers and tests have no `document.fonts`.
  const [isReady, setIsReady] = useState(() => !document.fonts || (document.fonts.status === 'loaded' && document.fonts.check(FONT)))
  useEffect(() => {
    if (isReady) return
    const done = () => setIsReady(true)
    const timer = setTimeout(done, WAIT_FOR_FONT)
    // The others too: the text around the card decides how high it is.
    void document.fonts.load(FONT).then(() => document.fonts.ready).then(done, done)
    return () => clearTimeout(timer)
  }, [isReady])
  return isReady
}
