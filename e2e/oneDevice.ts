import type { Reporter, Suite } from '@playwright/test/reporter'

/** The project in playwright.config.ts that gets the tests with both tags, also when one comes from a `describe`. */
export const NO_DEVICE = 'no device'

/** Fails the run if a test has both `@phone` and `@desktop`: each keeps it off the other device, so it would run on none. */
export default class OneDevice implements Reporter {
  private wrong: string[] = []

  onBegin(_: unknown, suite: Suite) {
    this.wrong = suite
      .allTests()
      .filter((test) => test.parent.project()?.name === NO_DEVICE)
      .map(({ location, title }) => `${location.file}:${location.line} ${title}`)
  }
  async onEnd() {
    if (!this.wrong.length) return
    console.error(`\nThese tests have both @phone and @desktop, so they run on no device. Remove one tag, or both to run on both:\n${this.wrong.join('\n')}`)
    return { status: 'failed' as const }
  }
  printsToStdio() {
    return false
  }
}
