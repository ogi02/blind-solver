import { useLayoutEffect, useRef, type RefObject } from 'react'

/** Of the letters, in px. */
const LARGEST = 40

type ScrambleTextProps = {
  scramble: string
  /** In px. A scramble that does not fit even then makes the card grow. */
  smallest: number
  ref: RefObject<HTMLParagraphElement | null>
}

/** As large as fits in what is left of the card, its parent. */
export function ScrambleText({ scramble, smallest, ref }: ScrambleTextProps) {
  const box = useRef<HTMLDivElement>(null)
  const smallWindow = useRef<HTMLSpanElement>(null)
  const wholeWindow = useRef<HTMLSpanElement>(null)

  useLayoutEffect(() => {
    const text = ref.current!
    const heightOf = (element: Element) => element.getBoundingClientRect().height
    const fit = () => {
      const { scrollX, scrollY } = window
      // Without the text, the card has the height that the page gives it.
      text.hidden = true
      const card = box.current!.parentElement!
      // The card is higher while the address bar is hidden. The letters have to fit with it, too.
      const grown = heightOf(card) - parseFloat(getComputedStyle(card).minHeight)
      const addressBar = heightOf(wholeWindow.current!) - heightOf(smallWindow.current!)
      const room = heightOf(box.current!) - Math.max(0, Math.min(grown, addressBar))
      text.hidden = false

      const setSize = (size: number) => (text.style.fontSize = `${size}px`)
      let size = smallest
      let tooLarge = LARGEST + 1
      while (tooLarge - size > 1) {
        const middle = Math.floor((size + tooLarge) / 2)
        setSize(middle)
        if (heightOf(text) <= room + 0.1) size = middle
        else tooLarge = middle
      }
      setSize(size)
      // The page was shorter for a moment, which can move it.
      if (window.scrollY !== scrollY) window.scrollTo(scrollX, scrollY)
    }
    fit()
    // When the window changes, but not when the address bar hides. Nothing that `fit` changes has an effect on the
    // observed element. The first call comes at once, for the size that is already known.
    let isFirst = true
    const observer = new ResizeObserver(() => {
      if (!isFirst) fit()
      isFirst = false
    })
    observer.observe(smallWindow.current!)
    return () => observer.disconnect()
  }, [scramble, smallest, ref])

  return (
    <div ref={box} className="grow">
      <p ref={ref} style={{ fontSize: smallest }} className="font-mono leading-[1.55] font-medium [word-spacing:4px]">
        {scramble}
      </p>
      <span aria-hidden="true" className="invisible fixed top-0 left-0 size-0 overflow-hidden">
        <span ref={smallWindow} className="block h-[100svh] w-screen" />
        <span ref={wholeWindow} className="block h-[100dvh]" />
      </span>
    </div>
  )
}
