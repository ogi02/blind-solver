import { useEffect } from 'react'
import { useTranslation } from 'react-i18next'
import { withEvent } from '../settings/schema.ts'
import { useDeviceSettings } from '../settings/store.ts'
import { useOrigin } from '../shell/origin.ts'
import { Page } from '../shell/Page.tsx'
import { Blocks } from './Blocks.tsx'
import { getLesson } from './lesson.ts'
import { SCRAMBLER, useFailsState } from './useFailsState.ts'

/** Pictures of what can be left after a solve with OP, and what probably happened. Looked up at any time, so it is no progress. */
export function FailsPage() {
  const { t, i18n } = useTranslation()
  const { from, backState, isBefore } = useOrigin()
  const { event } = useFailsState()
  const [, setDevice] = useDeviceSettings()
  // The scrambler that was opened from here may show another event by now. The way back leads to the one from before.
  useEffect(() => {
    if (from === SCRAMBLER && event) setDevice((s) => withEvent(s, event))
  }, [from, event, setDevice])
  return (
    <Page title={t('fails.title')} back={from ?? '/learn'} backInHistory={isBefore} backState={backState}>
      <article className="flex max-w-prose flex-col gap-4 leading-6">
        <Blocks blocks={getLesson('fails', i18n.language)!.chapters[0].blocks} type="edge" />
      </article>
    </Page>
  )
}
