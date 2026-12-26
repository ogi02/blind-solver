/** A day starts at 4 in the morning, so that a late evening still counts as the same day. */
const DAY_START_HOUR = 4
const DAY = 24 * 60 * 60 * 1000

/** When the next day starts. By the local clock, so a day can have 23 or 25 hours. */
export function nextDayStart(time: number): number {
  const start = new Date(time)
  start.setHours(DAY_START_HOUR, 0, 0, 0)
  if (start.getTime() <= time) start.setDate(start.getDate() + 1)
  return start.getTime()
}

/** The number of the local day, the same all day long and one more on the next. */
export function dayOf(time: number): number {
  const offset = new Date(time).getTimezoneOffset() * 60 * 1000
  return Math.floor((time - offset - DAY_START_HOUR * 60 * 60 * 1000) / DAY)
}
