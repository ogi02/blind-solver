import { useEffect, useState, type RefObject } from 'react'
import { useTranslation } from 'react-i18next'
import { Toast } from '../components/Toast.tsx'

const SHOWN_FOR = 4000

/** `copy` puts text on the clipboard. Where that is blocked, it selects the element that shows the text. */
export function useCopy() {
  const { t } = useTranslation()
  const [result, setResult] = useState<{ key: 'copied' | 'copyFailed' } | null>(null)
  useEffect(() => {
    if (!result) return
    const timer = setTimeout(() => setResult(null), SHOWN_FOR)
    return () => clearTimeout(timer)
  }, [result])

  const copy = async (text: string, element: RefObject<HTMLElement | null>) => {
    try {
      await navigator.clipboard.writeText(text)
      setResult({ key: 'copied' })
    } catch {
      if (element.current) {
        element.current.querySelector('details')?.setAttribute('open', '')
        window.getSelection()?.selectAllChildren(element.current)
      }
      setResult({ key: 'copyFailed' })
    }
  }
  return { copy, toast: <Toast message={result && t(`scramble.${result.key}`)} atTop /> }
}
