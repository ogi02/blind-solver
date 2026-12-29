// @vitest-environment node
import { afterEach, beforeAll, beforeEach, describe, expect, test, vi } from 'vitest'
import { SPEFFZ } from '../cube'
import { findCaseSet, loadCaseSet, readOverrides, saveImported, saveOverride } from '../methods/cases'
import { clearPair, importPairs, readPairs, savePairs } from '../pairs/pairs'
import { saveReview, type Review } from '../review/logs'
import { countStartingOver, pairCards } from '../review/pairCards'
import { getProgress } from '../review/schedule'
import { DEFAULT_USER_SETTINGS } from '../settings/schema'
import { claimDevice, sync } from '../sync/engine'
import { createFakeAccounts, type FakeAccounts } from '../test/fakeAccount'
import { createBackup, restoreBackup } from './backup'
import { Database } from './db'
import { undoChange } from './undo'

let accounts: FakeAccounts
let user: string
let count = 0
const open: Database[] = []

beforeAll(async () => {
  accounts = await createFakeAccounts()
}, 30_000)
beforeEach(async () => {
  user = crypto.randomUUID()
  await accounts.addUser(user)
})
afterEach(() => {
  vi.useRealTimers()
  vi.restoreAllMocks()
  for (const db of open.splice(0)) db.close()
})

const device = () => {
  const db = new Database(`undo-${++count}`)
  open.push(db)
  return db
}
const syncAll = async (...devices: Database[]) => {
  for (const db of devices) {
    await claimDevice(db, user)
    await sync(db, accounts.remote(user), user)
  }
}
/** Moves the clock without stopping timers, which IndexedDB and Postgres need. */
const setTime = (time: number) => {
  vi.useFakeTimers({ toFake: ['Date'] })
  vi.setSystemTime(time)
}
/** With the time each was saved, which decides the order of new flashcards. */
const content = async (db: Database) => Object.fromEntries(await readPairs(db))
const words = async (db: Database) => Object.fromEntries([...(await readPairs(db))].map(([pair, { word }]) => [pair, word]))
const entry = (pair: string, word: string, note = '') => ({ pair, word, note })

const OLD = [entry('AB', 'abbey', 'big'), entry('AC', 'acid')]
const NEW = [entry('AB', 'abbot', 'small'), entry('AC', 'acorn'), entry('AD', 'adder')]
/** Some pairs, saved at different times, one of them cleared. */
async function fill(db: Database) {
  setTime(Date.UTC(2026, 0, 2))
  await savePairs(db, [OLD[0]])
  setTime(Date.UTC(2026, 0, 1))
  await savePairs(db, [OLD[1], entry('AE', 'aero')])
  vi.useRealTimers()
  await clearPair(db, 'AE')
}

describe('undoing an import', () => {
  test('brings back old words, notes and their order, and removes new pairs', async () => {
    const db = device()
    await fill(db)
    const before = await content(db)
    const undo = await importPairs(db, [...NEW, entry('AE', 'aeon')])
    expect(await words(db)).toEqual({ AB: 'abbot', AC: 'acorn', AD: 'adder', AE: 'aeon' })
    await undoChange(db, undo)
    expect(await content(db)).toEqual(before)
    // Also a second time.
    const again = await importPairs(db, NEW)
    await undoChange(db, again)
    expect(await content(db)).toEqual(before)
  })

  test.each([
    ['no clock is wrong', 0],
    ['the clock is a day ahead, which the account corrects', 86_400_000],
    ['the clock is a day behind', -86_400_000],
  ])('reaches other devices, also after a sync in between, when %s', async (_, wrong) => {
    const [phone, laptop] = [device(), device()]
    await fill(phone)
    const before = await content(phone)
    await syncAll(phone, laptop)
    const start = Date.now()
    setTime(start + wrong)
    const undo = await importPairs(phone, NEW)
    await syncAll(phone, laptop, phone)
    expect(await words(laptop)).toEqual({ AB: 'abbot', AC: 'acorn', AD: 'adder' })
    setTime(start + wrong + 5000)
    await undoChange(phone, undo)
    expect(await content(phone)).toEqual(before)
    vi.useRealTimers()
    // The server's clock has to pass the time of the import too.
    await syncAll(phone, laptop, phone)
    expect(await content(laptop)).toEqual(before)
    expect(await content(phone)).toEqual(before)
  })

  test('works before anything was sent, and while the import is being sent', async () => {
    const [phone, laptop] = [device(), device()]
    await fill(phone)
    const before = await content(phone)
    await syncAll(phone, laptop)
    await undoChange(phone, await importPairs(phone, NEW))
    await syncAll(phone, laptop)
    expect(await content(laptop)).toEqual(before)

    const undo = await importPairs(phone, NEW)
    const remote = accounts.remote(user)
    let isFirst = true
    await sync(phone, {
      ...remote,
      push: async (changes) => {
        await remote.push(changes)
        if (isFirst) await undoChange(phone, undo)
        isFirst = false
      },
    }, user)
    await syncAll(laptop)
    expect(await content(phone)).toEqual(before)
    expect(await content(laptop)).toEqual(before)
  })

  describe.each([
    ['right', 0, 0],
    ['a day ahead', 86_400_000, 0],
    ['a day behind', -86_400_000, 0],
    ['right, and that of the other device a day behind', 0, -86_400_000],
  ])('with a clock that is %s', (_, wrong, otherWrong) => {
    /** The laptop has the import of the phone, and saves two of its pairs without the phone knowing. */
    const edit = async () => {
      const [phone, laptop] = [device(), device()]
      const start = Date.now()
      setTime(start - 5000)
      await savePairs(phone, OLD)
      await syncAll(phone, laptop)
      setTime(start + wrong)
      const undo = await importPairs(phone, NEW)
      await syncAll(phone, laptop)
      setTime(start + otherWrong + 1000)
      await savePairs(laptop, [entry('AB', 'mine'), entry('AD', 'mine too')])
      setTime(start + wrong + 60_000)
      return { phone, laptop, undo }
    }
    const kept = { AB: 'mine', AC: 'acid', AD: 'mine too' }

    test.each(['the edit', 'the undoing'])('an edit on another device that was not loaded yet stays, when %s is sent first', async (first) => {
      const { phone, laptop, undo } = await edit()
      if (first === 'the edit') await syncAll(laptop)
      await undoChange(phone, undo)
      await syncAll(phone, laptop, phone)
      expect(await words(phone)).toEqual(kept)
      expect(await words(laptop)).toEqual(kept)
    })
  })

  test('a backup that replaced everything on another device stays, also with a clock that is behind', async () => {
    const [phone, laptop] = [device(), device()]
    await savePairs(phone, OLD)
    await syncAll(phone, laptop)
    const backup = await createBackup(laptop)
    for (const record of backup.records) if (record.id === 'AB') record.data = { word: 'saved', note: '' }
    const undo = await importPairs(phone, NEW)
    await savePairs(phone, [entry('AF', 'after')])
    await syncAll(phone, laptop)
    setTime(Date.now() - 86_400_000)
    await restoreBackup(laptop, backup, 'replace')
    vi.useRealTimers()
    // The phone sends first, without knowing of the backup.
    await undoChange(phone, undo)
    await syncAll(phone, laptop, phone)
    for (const db of [phone, laptop]) expect(await words(db)).toEqual({ AB: 'saved', AC: 'acid' })
  })

  test('an edit on another device wins over an import that was undone before it was sent', async () => {
    const [phone, laptop] = [device(), device()]
    await fill(phone)
    await syncAll(phone, laptop)
    const undo = await importPairs(phone, NEW)
    setTime(Date.now() + 1000)
    await savePairs(laptop, [entry('AB', 'mine'), entry('AD', 'mine too')])
    await syncAll(laptop)
    await undoChange(phone, undo)
    await syncAll(phone, laptop)
    for (const db of [phone, laptop]) expect(await words(db)).toEqual({ AB: 'mine', AC: 'acid', AD: 'mine too' })
  })

  test('both devices agree when an edit without the import has the very time of the undoing', async () => {
    for (const isEditFirst of [true, false]) {
      user = crypto.randomUUID()
      await accounts.addUser(user)
      const [phone, laptop] = [device(), device()]
      await savePairs(phone, OLD)
      await syncAll(phone, laptop)
      const time = Date.now() + 1000
      setTime(time)
      const undo = await importPairs(phone, NEW)
      setTime(time + 1)
      await savePairs(laptop, [entry('AB', 'mine')])
      await undoChange(phone, undo)
      await syncAll(...(isEditFirst ? [laptop, phone, laptop] : [phone, laptop, phone]))
      expect((await words(phone)).AB).toBe(isEditFirst ? 'mine' : 'abbey')
      expect(await content(laptop)).toEqual(await content(phone))
      vi.useRealTimers()
    }
  })

  test('an own alg saved on another device that was not loaded yet stays', async () => {
    const [phone, laptop] = [device(), device()]
    const set = await loadCaseSet(findCaseSet('edge', '3style')!)
    const algs = ['AB', 'AD'].map((pair) => ({ pair, text: set.cases[pair], isDefault: false }))
    await syncAll(phone, laptop)
    const undo = await saveImported(phone, set, algs, { from: 'paste' })
    await syncAll(phone, laptop)
    setTime(Date.now() + 1000)
    await saveOverride(laptop, set, 'AB', { text: "M2 D S D2 S' D2 D' M2", isSetup: false })
    await syncAll(laptop)
    setTime(Date.now() + 1000)
    await undoChange(phone, undo)
    await syncAll(phone, laptop)
    for (const db of [phone, laptop]) {
      const found = await readOverrides(db, set)
      expect([...found.keys()]).toEqual(['edge/3style/AB'])
      expect(found.get('edge/3style/AB')!.text).toBe("M2 D S D2 S' D2 D' M2")
    }
  })

  test('leaves what was changed since, here or on another device', async () => {
    const [phone, laptop] = [device(), device()]
    await fill(phone)
    await syncAll(phone, laptop)
    const undo = await importPairs(phone, [...NEW, entry('AF', 'afro'), entry('AG', 'agent')])
    await syncAll(phone, laptop)
    setTime(Date.now() + 1000)
    await savePairs(phone, [entry('AB', 'abacus')])
    // The note only, a pair that was cleared, and one that was changed and changed back.
    await savePairs(laptop, [entry('AC', 'acorn', 'from an oak'), entry('AF', 'africa')])
    await clearPair(laptop, 'AG')
    setTime(Date.now() + 1000)
    await savePairs(laptop, [entry('AF', 'afro')])
    await syncAll(laptop, phone)
    await undoChange(phone, undo)
    await syncAll(phone, laptop)
    for (const db of [phone, laptop]) {
      expect(await content(db)).toMatchObject({ AB: { word: 'abacus' }, AC: { word: 'acorn', note: 'from an oak' }, AF: { word: 'afro' } })
      expect(Object.keys(await content(db)).sort()).toEqual(['AB', 'AC', 'AF'])
    }
  })

  test('changes nothing at all when it fails', async () => {
    const db = device()
    await fill(db)
    const before = await content(db)
    const undo = await importPairs(db, NEW)
    vi.spyOn(db.records, 'bulkPut').mockRejectedValueOnce(new Error('full'))
    await expect(undoChange(db, undo)).rejects.toThrow('full')
    expect((await words(db)).AB).toBe('abbot')
    await undoChange(db, undo)
    expect(await content(db)).toEqual(before)
  })

  test('brings back own algs, also those that the import removed, with where they come from', async () => {
    const [phone, laptop] = [device(), device()]
    const set = await loadCaseSet(findCaseSet('edge', '3style')!)
    const app = set.cases.AB
    const own = "M2 D S D2 S' D2 D' M2"
    await saveImported(phone, set, [{ pair: 'AB', text: own, isDefault: false }], { from: 'file', name: 'mine.csv' })
    await saveOverride(phone, set, 'AD', { text: set.cases.AD, isSetup: false })
    const before = await readOverrides(phone, set)
    const undo = await saveImported(
      phone,
      set,
      [{ pair: 'AB', text: app, isDefault: true }, { pair: 'BA', text: set.cases.BA, isDefault: false }, { pair: 'AD', text: set.cases.AD, isDefault: false }],
      { from: 'paste' },
    )
    expect([...(await readOverrides(phone, set)).keys()].sort()).toEqual(['edge/3style/AD', 'edge/3style/BA'])
    await syncAll(phone, laptop, phone)
    await undoChange(phone, undo)
    await syncAll(phone, laptop)
    expect(await readOverrides(phone, set)).toEqual(before)
    expect(await readOverrides(laptop, set)).toEqual(before)
  })

  test('all pairs take a moment only', async () => {
    const db = device()
    const all = (word: string) => [...SPEFFZ].flatMap((a) => [...SPEFFZ].map((b) => entry(a + b, `${word} ${a}${b}`)))
    await savePairs(db, all('old'))
    const before = await content(db)
    const started = performance.now()
    await undoChange(db, await importPairs(db, all('new')))
    expect(performance.now() - started).toBeLessThan(3000)
    expect(await content(db)).toEqual(before)
  })
})

describe('flashcards that start over', () => {
  const review = (card: string, answer: string, at: number): Review => ({ id: `${card}/${at}`, card, answer, grade: 3, at })
  const settings = (wordToPair: boolean) => ({ letters: SPEFFZ, cards: { ...DEFAULT_USER_SETTINGS.cards, wordToPair } })

  test.each([[false, 1], [true, 3]])('are as many as really lose their progress, and come back (word to pair: %s)', async (wordToPair, expected) => {
    const db = device()
    await savePairs(db, [entry('AB', 'abbey'), entry('AC', 'acid'), entry('AD', 'adder'), entry('AE', 'aero'), entry('AF', 'afro')])
    const reviews = [
      review('pair/AB', 'abbey', 1), review('word/AB', 'abbey', 2),
      // Only the capitals and spaces change.
      review('pair/AC', 'acid', 3),
      // It had the new word before.
      review('pair/AD', 'adder', 4), review('pair/AD', 'Adidas', 5),
      // Only the other direction.
      review('word/AE', 'aero', 6),
      // Reviewed with an older word only.
      review('pair/AF', 'africa', 7),
    ]
    for (const one of reviews) await saveReview(db, one)
    const changes = [entry('AB', 'abbot'), entry('AC', 'ACID'), entry('AD', 'adidas'), entry('AE', 'aeon'), entry('AF', 'afar')]
    const progress = async () => getProgress(pairCards(await readPairs(db), settings(wordToPair)), reviews, 0.9)

    const announced = countStartingOver(await readPairs(db), changes, settings(wordToPair), reviews)
    const before = await progress()
    const undo = await importPairs(db, changes)
    const after = await progress()
    expect([...before.keys()].filter((id) => !after.has(id))).toHaveLength(announced)
    expect(announced).toBe(expected)
    await undoChange(db, undo)
    expect(await progress()).toEqual(before)
  })
})
