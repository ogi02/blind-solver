import { useTranslation } from 'react-i18next'
import { version } from '../../package.json'
import { Section } from '../components/controls.tsx'
import { ExternalLink } from '../components/ExternalLink.tsx'
import { Illustration } from '../shell/Logo.tsx'
import { Page } from '../shell/Page.tsx'

const REPOSITORY = 'https://github.com/ogi02/blind-solver'

/** Who the methods come from. Only sources that were read and say the same are linked. */
const METHODS = [
  {
    id: 'pochmann',
    sources: [{ name: 'Stefan Pochmann: M2/R2', url: 'https://web.archive.org/web/20100821202226/http://www.stefan-pochmann.de/spocc/blindsolving/M2R2' }],
  },
  {
    id: 'orozco',
    sources: [
      { name: 'Cubing History: Orozco', url: 'https://www.cubinghistory.com/BlindfoldSolving/Methods/Orozco' },
      { name: 'Orozco tutorial', url: 'https://docs.google.com/document/d/1sPvzowlU1M6PV_CQhQnf6RthclGAMJEvf5wXNSZJQAg' },
    ],
  },
  { id: 'threeStyle', sources: [{ name: 'Cubing History: 3-Style', url: 'https://www.cubinghistory.com/BlindfoldSolving/Methods/3Style' }] },
  { id: 'r2', sources: [{ name: 'Cubing History: M2/R2', url: 'https://www.cubinghistory.com/BlindfoldSolving/Methods/M2R2' }] },
  { id: 'u2', sources: [] },
  { id: 'speffz', sources: [{ name: 'Cubing History: Techniques', url: 'https://www.cubinghistory.com/BlindfoldSolving/Techniques' }] },
] as const

const CREDITS = [
  {
    name: 'ts-fsrs',
    use: 'reviews',
    license: 'MIT',
    url: 'https://github.com/open-spaced-repetition/ts-fsrs',
  },
  { name: 'cubing.js', use: 'scrambles', license: 'MPL-2.0', url: 'https://github.com/cubing/cubing.js' },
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
        <Illustration size={56} />
        <div>
          <p className="text-xl font-bold">Blind Learner</p>
          <p className="text-[13px] text-muted">{t('about.version', { version })}</p>
        </div>
      </div>
      <p className="text-[15px] leading-[23px]">{t('about.text')}</p>
      <a href={REPOSITORY} className={`${link} flex min-h-11 items-center self-start`}>
        {t('about.source')}
      </a>
      <Section title={t('about.methods.title')}>
        {METHODS.map(({ id, sources }) => (
          <div key={id} className="px-3.5 py-2.5 text-[15px]">
            <h3 className="font-medium">{t(`about.methods.${id}.name`)}</h3>
            <p className="text-[13px] leading-[19px] text-muted">{t(`about.methods.${id}.credit`)}</p>
            {sources.length > 0 && (
              <ul className="-mb-1.5 flex flex-wrap gap-x-5">
                {sources.map(({ name, url }) => (
                  <li key={url} lang="en">
                    <ExternalLink to={url}>{name}</ExternalLink>
                  </li>
                ))}
              </ul>
            )}
          </div>
        ))}
      </Section>
      <Section title={t('about.credits')}>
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
      <p className="text-[13px] text-muted">
        {t('about.license')} {t('about.illustration')}
      </p>
    </Page>
  )
}
