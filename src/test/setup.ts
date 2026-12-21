import '@testing-library/jest-dom/vitest'
// Before anything that loads Dexie, which looks for the database only once.
import 'fake-indexeddb/auto'
import { cleanup } from '@testing-library/react'
import { afterEach } from 'vitest'

// Some tests run in Node, without a page.
if (typeof window !== 'undefined') {
  const { startI18n } = await import('../i18n/index.ts')
  startI18n()
}

afterEach(cleanup)
