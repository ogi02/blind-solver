import { useLayoutEffect, useRef, type RefObject } from 'react'

/** Of the letters, in px. */
const LARGEST = 40

type ScrambleTextProps = {
  scramble: string
  /** In px. A scramble that does not fit even then makes the card grow. */
  smallest: number
  ref: RefObject<HTMLParagraphElement | null>
}

/** As large as fits in what is left of the card, its parent, and above the bar with the buttons. */
export function ScrambleText({ scramble, smallest, ref }: ScrambleTextProps) {
  const box = useRef<HTMLDivElement>(null)
  const smallWindow = useRef<HTMLSpanElement>(null)
  const wholeWindow = useRef<HTMLSpanElement>(null)

  useLayoutEffect(() => {
    const text = ref.current!
    const heightOf = (element: Element) => element.getBoundingClientRect().height
    /** Of the window, when it was last measured. */
    let measured: DOMRect
    const fit = () => {
      measured = smallWindow.current!.getBoundingClientRect()
      const { scrollX, scrollY } = window
      // Without the text, the card has the height that the page gives it.
      text.hidden = true
      const card = box.current!.parentElement!
      // The card is higher while the address bar is hidden. The letters have to fit with it, too.
      const grown = heightOf(card) - parseFloat(getComputedStyle(card).minHeight)
      const addressBar = heightOf(wholeWindow.current!) - measured.height
      let room = heightOf(box.current!) - Math.max(0, Math.min(grown, addressBar))
      // In a low window the card goes on behind the bar, unless the bar is beside it. It counts what can be seen before scrolling.
      const bar = card.parentElement!.querySelector('[data-bottom-bar]')!
      if (bar.getBoundingClientRect().left < card.getBoundingClientRect().right) {
        const barTop = measured.height - parseFloat(getComputedStyle(bar).bottom) - heightOf(bar)
        room = Math.min(room, barTop - (box.current!.getBoundingClientRect().top + window.scrollY))
      }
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
    // observed element. The first call comes at once, usually for the size that is already known.
    const observer = new ResizeObserver(() => {
      const { width, height } = smallWindow.current!.getBoundingClientRect()
      if (width !== measured.width || height !== measured.height) fit()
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
        {/* Without the camera, whose place can be known later than the size. The space at the bottom can change with the address bar. */}
        <span ref={smallWindow} className="block h-[100svh] w-[calc(100vw-env(safe-area-inset-left)-env(safe-area-inset-right))]" />
        <span ref={wholeWindow} className="block h-[100dvh]" />
      </span>
    </div>
  )
}
