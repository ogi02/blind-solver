import { act, render, screen } from '@testing-library/react'
import { afterEach, expect, test, vi } from 'vitest'
import { ImportMessage } from '../components/ImportMessage'
import { importPairs, readPairs } from '../pairs/pairs'
import { db } from './db'
import { closeLastImport, setLastImport, undoLastImport } from './lastImport'

afterEach(async () => {
  act(closeLastImport)
  await db.wipe()
})
const importOne = async (word: string) => {
  const undo = await importPairs(db, [{ pair: 'AB', word, note: '' }])
  act(() => setLastImport({ target: 'pairs', count: 1, leftOut: 0 }, undo))
}

test('the message is only on its page, and the next import replaces it', async () => {
  await importOne('abbey')
  await importOne('abbot')
  render(<ImportMessage target="edge/3style" />)
  expect(screen.queryByRole('button')).toBeNull()
  const { unmount } = render(<ImportMessage target="pairs" />)
  await vi.waitFor(() => expect(screen.getByRole('status')).toHaveTextContent('1 pair imported'))
  await act(async () => {
    // Twice, as with a double tap.
    await Promise.all([undoLastImport(), undoLastImport()])
  })
  // Only the last one is taken back.
  expect((await readPairs(db)).get('AB')?.word).toBe('abbey')
  expect(screen.getByRole('status')).toHaveTextContent('Import undone')
  unmount()
  render(<ImportMessage target="pairs" />)
  expect(screen.queryByText('Import undone')).toBeNull()
})

test('nothing of one account can be undone in the next one', async () => {
  await db.setMeta('owner', 'one')
  await importOne('abbey')
  render(<ImportMessage target="pairs" />)
  expect(screen.getByRole('button', { name: 'Undo' })).toBeVisible()
  await new Promise((resolve) => setTimeout(resolve, 50))
  await act(() => db.wipe())
  await vi.waitFor(() => expect(screen.queryByRole('button', { name: 'Undo' })).toBeNull())
})
