import { fireEvent, render, screen } from '@testing-library/react'
import { useState } from 'react'
import { beforeEach, expect, test, vi } from 'vitest'
import { UpdateToast } from './UpdateToast'

const sw = vi.hoisted(() => ({ waiting: false, update: vi.fn() }))

vi.mock('virtual:pwa-register/react', () => ({
  useRegisterSW: () => ({
    needRefresh: useState(sw.waiting),
    offlineReady: useState(false),
    updateServiceWorker: sw.update,
  }),
}))

beforeEach(() => {
  sw.waiting = false
  sw.update.mockReset()
})

test('shows nothing while the app is up to date', () => {
  const { container } = render(<UpdateToast />)
  expect(container).toBeEmptyDOMElement()
})

test('reloads only when the user asks', () => {
  sw.waiting = true
  render(<UpdateToast />)
  expect(screen.getByRole('status')).toHaveTextContent('New version available')
  expect(sw.update).not.toHaveBeenCalled()
  fireEvent.click(screen.getByRole('button', { name: 'Reload' }))
  expect(sw.update).toHaveBeenCalledWith(true)
})

test('can be dismissed without reloading', () => {
  sw.waiting = true
  render(<UpdateToast />)
  fireEvent.click(screen.getByRole('button', { name: 'Dismiss' }))
  expect(screen.queryByRole('status')).toBeNull()
  expect(sw.update).not.toHaveBeenCalled()
})
