import { act, fireEvent, render, screen } from '@testing-library/react'
import { useState } from 'react'
import { afterEach, beforeEach, expect, test, vi } from 'vitest'
import type { RegisterSWOptions } from 'vite-plugin-pwa/types'
import { UpdateToast } from './UpdateToast'

// The reload itself is covered in a real browser by e2e/update.spec.ts.
const sw = vi.hoisted(() => ({
  options: {} as RegisterSWOptions,
  setNeedRefresh: (_value: boolean) => {},
}))

vi.mock('virtual:pwa-register/react', () => ({
  useRegisterSW: (options: RegisterSWOptions) => {
    const needRefresh = useState(false)
    sw.options = options
    sw.setNeedRefresh = needRefresh[1]
    return { needRefresh }
  },
}))

beforeEach(() => vi.useFakeTimers())
afterEach(() => vi.useRealTimers())

test('announces an update in a status element that already exists', () => {
  render(<UpdateToast />)
  const status = screen.getByRole('status')
  expect(status).toBeEmptyDOMElement()
  expect(screen.queryByRole('button')).toBeNull()

  act(() => sw.setNeedRefresh(true))
  expect(status).toBeInTheDocument()
  expect(status).toHaveTextContent('New version available')

  fireEvent.click(screen.getByRole('button', { name: 'Dismiss' }))
  expect(status).toBeEmptyDOMElement()
})

test('checks for updates when the app is resumed, at most once an hour', () => {
  render(<UpdateToast />)
  const update = vi.fn().mockRejectedValue(new Error('offline'))
  const resume = () => document.dispatchEvent(new Event('visibilitychange'))
  sw.options.onRegisteredSW?.('/sw.js', { update } as unknown as ServiceWorkerRegistration)

  resume()
  expect(update).not.toHaveBeenCalled()
  vi.advanceTimersByTime(61 * 60 * 1000)
  resume()
  resume()
  expect(update).toHaveBeenCalledTimes(1)
})
