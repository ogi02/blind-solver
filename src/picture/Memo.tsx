import { toDisplay } from '../cube'
import { useUserSettings } from '../settings/store.ts'

/** In pairs, with the letters marked that are new. */
export function Memo({ memo, before }: { memo: string; before: number }) {
  const [{ letters }] = useUserSettings()
  if (!memo) return '–'
  return [...toDisplay(memo, letters)].map((letter, index) => (
    <span key={index}>
      {index > 0 && index % 2 === 0 && ' '}
      {index < before ? letter : <mark className="rounded bg-accent px-1 text-on-accent">{letter}</mark>}
    </span>
  ))
}
