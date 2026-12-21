/** A day starts at 4 in the morning, so that a late evening still counts as the same day. */
const DAY_START_HOUR = 4
const DAY = 24 * 60 * 60 * 1000

/** The number of the local day, the same all day long and one more on the next. */
export function dayOf(time: number): number {
  const offset = new Date(time).getTimezoneOffset() * 60 * 1000
  return Math.floor((time - offset - DAY_START_HOUR * 60 * 60 * 1000) / DAY)
}
