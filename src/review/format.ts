import type { TFunction } from 'i18next'

const MINUTE = 60 * 1000
const DAY = 24 * 60 * MINUTE

/** Short, for the grade buttons: "10m", "3d", "2.5mo". */
export function formatInterval(t: TFunction, language: string, time: number): string {
  const [value, unit] = split(time)
  const number = new Intl.NumberFormat(language, { maximumFractionDigits: 1 }).format(value)
  return t(`review.units.${unit}`, { number })
}

function split(time: number) {
  const minutes = Math.max(1, Math.round(time / MINUTE))
  if (minutes < 60) return [minutes, 'minutes'] as const
  const days = Math.round(time / DAY)
  if (days < 1) return [Math.round(minutes / 60), 'hours'] as const
  if (days < 31) return [days, 'days'] as const
  return days < 365 ? ([days / 30.4, 'months'] as const) : ([days / 365, 'years'] as const)
}

/** "today", "tomorrow", "in 3 days". */
export const formatDays = (language: string, days: number) =>
  new Intl.RelativeTimeFormat(language, { numeric: 'auto' }).format(days, 'day')
