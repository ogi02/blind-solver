import { useTranslation } from 'react-i18next'
import { version } from '../../package.json'
import { Section } from '../components/controls.tsx'
import { Page } from '../shell/Page.tsx'

const REPOSITORY = 'https://github.com/ogi02/blind-solver'

const CREDITS = [
  { name: 'CMU Pronouncing Dictionary', use: 'sounds', license: 'BSD-2', url: 'https://github.com/cmusphinx/cmudict' },
  { name: 'Lancaster Sensorimotor Norms', use: 'imagery', license: 'CC BY 4.0', url: 'https://osf.io/7emr6/' },
  { name: 'WordNet 3.0', use: 'wordKinds', license: 'WordNet', url: 'https://wordnet.princeton.edu' },
  {
    name: 'google-books-ngram-frequency',
    use: 'frequency',
    license: 'CC BY 3.0',
    url: 'https://github.com/orgtre/google-books-ngram-frequency',
  },
  {
    name: 'ts-fsrs',
    use: 'reviews',
    license: 'MIT',
    url: 'https://github.com/open-spaced-repetition/ts-fsrs',
  },
  { name: 'Inter · JetBrains Mono', use: 'fonts', license: 'OFL-1.1', url: 'https://fontsource.org' },
  { name: 'Dexie', use: 'storage', license: 'Apache-2.0', url: 'https://dexie.org' },
  { name: 'Supabase', use: 'sync', license: 'MIT', url: 'https://supabase.com' },
] as const

const link = 'text-[15px] font-semibold text-accent-text underline-offset-4 hover:underline'

export function AboutPage() {
  const { t } = useTranslation()
  return (
    <Page title={t('about.title')} back="/settings">
      <div className="flex items-center gap-3.5">
        <span aria-hidden="true" className="flex size-14 items-center justify-center rounded-card bg-accent font-mono text-[22px] font-bold text-on-accent">
          BL
        </span>
        <div>
          <p className="text-xl font-bold">Blind Learner</p>
          <p className="text-[13px] text-muted">{t('about.version', { version })}</p>
        </div>
      </div>
      <p className="text-[15px] leading-[23px]">{t('about.text')}</p>
      <a href={REPOSITORY} className={`${link} flex min-h-11 items-center self-start`}>
        {t('about.source')}
      </a>
      <Section title={t('about.credits')} note={t('about.wordsNote')}>
        {CREDITS.map(({ name, use, license, url }) => (
          <a key={name} href={url} className="flex min-h-13 items-center gap-3 px-3.5 py-2.5 -outline-offset-2">
            <span className="flex-1">
              <span className="block text-[15px] font-medium">{name}</span>
              <span className="block text-xs text-muted">{t(`about.uses.${use}`)}</span>
            </span>
            <span className="font-mono text-xs text-muted">{license}</span>
          </a>
        ))}
      </Section>
      <a href="/licenses.txt" className={`${link} flex min-h-11 items-center self-start`}>
        {t('about.licenses')}
      </a>
    </Page>
  )
}
