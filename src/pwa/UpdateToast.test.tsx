import { act, fireEvent, render, screen } from '@testing-library/react'
import { afterEach, beforeEach, expect, test, vi } from 'vitest'
import { UpdateToast } from './UpdateToast'

// Reloading and multiple tabs are covered in a real browser by e2e/update.spec.ts.
const update = vi.fn()
let registration: EventTarget & { installing: unknown; waiting: unknown; active: unknown }

beforeEach(() => {
  vi.useFakeTimers()
  vi.stubEnv('PROD', true)
  update.mockReset().mockRejectedValue(new Error('offline'))
  registration = Object.assign(new EventTarget(), { installing: null, waiting: null, active: null, update })
  const container = Object.assign(new EventTarget(), { register: vi.fn().mockResolvedValue(registration) })
  Object.defineProperty(navigator, 'serviceWorker', { value: container, configurable: true })
})

afterEach(() => {
  vi.useRealTimers()
  vi.unstubAllEnvs()
  Reflect.deleteProperty(navigator, 'serviceWorker')
})

function install() {
  const worker = Object.assign(new EventTarget(), { state: 'installing' })
  registration.installing = worker
  registration.dispatchEvent(new Event('updatefound'))
  worker.state = 'installed'
  act(() => void worker.dispatchEvent(new Event('statechange')))
}

test('announces updates, but not the first install, in an existing status element', async () => {
  await act(async () => void render(<UpdateToast />))
  const status = screen.getByRole('status')
  install()
  expect(status).toBeEmptyDOMElement()
  expect(screen.queryByRole('button')).toBeNull()

  registration.active = {}
  install()
  expect(status).toBeInTheDocument()
  expect(status).toHaveTextContent('New version available')

  fireEvent.click(screen.getByRole('button', { name: 'Dismiss' }))
  expect(status).toBeEmptyDOMElement()
})

test('announces an update that was already waiting', async () => {
  registration.waiting = {}
  await act(async () => void render(<UpdateToast />))
  expect(screen.getByRole('status')).toHaveTextContent('New version available')
})

test('waits while it is held, and then comes', async () => {
  registration.active = {}
  let view!: ReturnType<typeof render>
  await act(async () => void (view = render(<UpdateToast isHeld />)))
  const status = screen.getByRole('status')
  install()
  expect(status).toBeEmptyDOMElement()
  expect(screen.queryByRole('button')).toBeNull()
  view.rerender(<UpdateToast />)
  expect(status).toHaveTextContent('New version available')
  view.rerender(<UpdateToast isHeld />)
  expect(status).toBeEmptyDOMElement()
})

test('checks for updates when the app is resumed, at most once an hour', async () => {
  await act(async () => void render(<UpdateToast />))
  const resume = () => document.dispatchEvent(new Event('visibilitychange'))
  resume()
  expect(update).not.toHaveBeenCalled()
  vi.advanceTimersByTime(61 * 60 * 1000)
  resume()
  resume()
  expect(update).toHaveBeenCalledTimes(1)
})
