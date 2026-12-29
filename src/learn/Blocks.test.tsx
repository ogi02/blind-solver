import { render, screen } from '@testing-library/react'
import { act } from 'react'
import i18n from 'i18next'
import { MemoryRouter } from 'react-router'
import { expect, test } from 'vitest'
import '../i18n'
import { findCaseSet } from '../methods/cases'
import { Blocks } from './Blocks'
import type { Block } from './lesson'

const text = (words: string): Block => ({ kind: 'text', spans: [{ kind: 'text', text: words }] })

// No lesson has two ways at the moment.
test('two ways to do the same: the basic one is open, and the other one a tap away', async () => {
  await act(() => i18n.changeLanguage('en'))
  render(
    <MemoryRouter>
      <Blocks type="edge" blocks={[{ kind: 'choice', basic: [text('One way')], advanced: [text('Another way')] }]} />
    </MemoryRouter>,
  )
  expect(screen.getByText('One way')).toBeInTheDocument()
  expect(screen.queryByText('Another way')).toBeNull()
  act(() => screen.getByRole('radio', { name: 'Advanced' }).click())
  expect(screen.getByText('Another way')).toBeInTheDocument()
  expect(screen.queryByText('One way')).toBeNull()
})

const show = async (blocks: Block[]) => {
  await act(() => i18n.changeLanguage('en'))
  render(
    <MemoryRouter>
      <Blocks type="corner" set={findCaseSet('corner', 'op')!} blocks={blocks} />
    </MemoryRouter>,
  )
}

test('a closed row: its text is there once it is opened', async () => {
  await show([{ kind: 'more', title: 'More', blocks: [text('Inside')] }])
  const row = screen.getByRole('button', { name: 'More' })
  expect(row).toHaveAttribute('aria-expanded', 'false')
  expect(screen.queryByText('Inside')).toBeNull()
  act(() => row.click())
  expect(screen.getByText('Inside')).toBeInTheDocument()
})

test('the pictures of a setup are open from the start', async () => {
  await show([{ kind: 'setup', letter: 'T' }])
  expect(screen.getAllByRole('figure').map((figure) => figure.querySelector('b')!.textContent!.trim())).toEqual(['Start', 'Setup', 'Swap: Y-perm', 'Undo the setup'])
  expect(screen.queryByRole('button')).toBeNull()
})
