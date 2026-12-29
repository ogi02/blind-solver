// @vitest-environment node
import { afterEach, beforeAll, beforeEach, describe, expect, test, vi } from 'vitest'
import { formatAlg } from '../cube'
import { Database } from '../data/db'
import { checkAlg, defaultAlg, findCaseSet, loadAllCaseSets, overrideId, readOverrides, saveImported, saveOverride, wholeAlg, type CaseSet } from '../methods/cases'
import en from '../i18n/en.json'
import bg from '../i18n/bg.json'
import { claimDevice, sync } from '../sync/engine'
import { createFakeAccounts, type FakeAccounts } from '../test/fakeAccount'
import { caseText, getLesson } from './lesson'
import { takeBack, takeOver, type Choice } from './takeOver'

const m2 = findCaseSet('edge', 'm2')!
const orozco = findCaseSet('corner', 'orozco')!
const op = findCaseSet('edge', 'op')!

let accounts: FakeAccounts
let user: string
let count = 0
const open: Database[] = []
beforeAll(async () => {
  await loadAllCaseSets()
  accounts = await createFakeAccounts()
}, 30_000)
beforeEach(async () => {
  user = crypto.randomUUID()
  await accounts.addUser(user)
})
afterEach(() => {
  vi.useRealTimers()
  for (const db of open.splice(0)) db.close()
})
const device = () => {
  const db = new Database(`take-over-${++count}`)
  open.push(db)
  return db
}
const syncAll = async (...devices: Database[]) => {
  for (const db of devices) {
    await claimDevice(db, user)
    await sync(db, accounts.remote(user), user)
  }
}
const setTime = (time: number) => {
  vi.useFakeTimers({ toFake: ['Date'] })
  vi.setSystemTime(time)
}
const stored = async (db: Database, set: CaseSet, letter: string) => {
  const record = await db.records.get(['alg', overrideId(set, letter)])
  return record && !record.deleted ? record.data : null
}

const tipAlgs = (set: CaseSet, language: string) =>
  getLesson(set.id, language)!.tips.flatMap(({ id, blocks }) => blocks.flatMap((block) => (block.kind === 'case' ? [{ id, letter: block.letter, text: caseText(block) }] : [])))
const [N_TURNED, N_STILL] = ["[l U' R' U: M2]", "[u R u': M2]"]

describe('"Use this one"', () => {
  test.each(['en', 'bg'])('saves exactly the alg in the box, which is another one than that of the app (%s)', async (language) => {
    const db = device()
    const all = [op, m2, orozco].flatMap((set) => tipAlgs(set, language).map((alg) => ({ ...alg, set })))
    expect([...new Set(all.map(({ set, id }) => `${set.id} ${id}`))]).toEqual([
      'edge/op tip-jperm', 'edge/m2 tip-algs', 'edge/m2 tip-setups', 'corner/orozco tip-forms', 'corner/orozco tip-dface',
    ])
    expect(all).toHaveLength(26)
    for (const { set, letter, text } of all) {
      await takeOver(db, set, letter, text)
      expect(await stored(db, set, letter), `${set.id} ${letter}`).toEqual({ text })
      const used = (await readOverrides(db, set)).get(overrideId(set, letter))!
      // As if it was typed.
      expect(used).toEqual((checkAlg(set, letter, text) as { alg: object }).alg)
      expect(formatAlg(wholeAlg(set, used), 3)).not.toBe(formatAlg(wholeAlg(set, defaultAlg(set, letter)), 3))
    }
  })

  test('does not save an alg that does something else', async () => {
    const db = device()
    await expect(takeOver(db, m2, 'M', "[x' U R U: M2]")).rejects.toThrow('edge/m2 M')
    expect(await stored(db, m2, 'M')).toBeNull()
  })

  test('"Undo" brings back what was there: nothing, or an own alg with its origin and everything else that is stored with it', async () => {
    const db = device()
    await takeBack(db, await takeOver(db, m2, 'N', N_TURNED))
    expect(await stored(db, m2, 'N')).toBeNull()

    await saveImported(db, m2, [{ pair: 'N', text: "[l U' R' U: M2]", isDefault: false }], { from: 'file', name: 'mine.csv' })
    await takeBack(db, await takeOver(db, m2, 'N', N_STILL))
    expect(await stored(db, m2, 'N')).toEqual({ text: "[l U' R' U: M2]", source: { from: 'file', name: 'mine.csv' } })

    const mine = { text: "R B' R' B", note: 'for the left hand' }
    await db.save('alg', [{ id: 'edge/m2/N', data: mine }])
    await takeBack(db, await takeOver(db, m2, 'N', N_STILL))
    expect(await stored(db, m2, 'N')).toEqual(mine)
  })

  test('the second alg for a letter replaces the first, and both can be undone, one after the other', async () => {
    const db = device()
    await saveOverride(db, m2, 'N', { text: "R B' R' B", isSetup: true })
    await takeOver(db, m2, 'H', "[r' U L U': M2]")
    const first = await takeOver(db, m2, 'N', N_TURNED)
    const second = await takeOver(db, m2, 'N', N_STILL)
    expect(await stored(db, m2, 'N')).toEqual({ text: N_STILL })
    const left = (await takeBack(db, second))([first, second])
    expect(left).toHaveLength(1)
    expect(await stored(db, m2, 'N')).toEqual({ text: N_TURNED })
    expect((await takeBack(db, left[0]))(left)).toEqual([])
    expect(await stored(db, m2, 'N')).toEqual({ text: "R B' R' B" })
    expect(await stored(db, m2, 'H')).toEqual({ text: "[r' U L U': M2]" })
  })
})

describe('on two devices', () => {
  const chooseBoth = async (db: Database) => {
    const choices: Choice[] = []
    for (const text of [N_TURNED, N_STILL]) choices.push(await takeOver(db, m2, 'N', text))
    return choices
  }
  const undoAll = async (db: Database, choices: readonly Choice[]) => {
    for (let left = choices; left.length; ) left = (await takeBack(db, left.at(-1)!))(left)
  }

  test('saving and undoing reach the other one, also with a sync after every step', async () => {
    const [phone, laptop] = [device(), device()]
    await saveOverride(phone, m2, 'N', { text: "R B' R' B", isSetup: true })
    await syncAll(phone, laptop)
    let choices: readonly Choice[] = await chooseBoth(phone)
    await syncAll(phone, laptop, phone)
    expect(await stored(laptop, m2, 'N')).toEqual({ text: N_STILL })
    for (const expected of [N_TURNED, "R B' R' B"]) {
      choices = (await takeBack(phone, choices.at(-1)!))(choices)
      await syncAll(phone, laptop, phone)
      for (const db of [phone, laptop]) expect(await stored(db, m2, 'N')).toEqual({ text: expected })
    }
  })

  test.each([['right', 0], ['a day behind', -86_400_000]])('a later edit on the other one stays, although this one does not know it (its clock is %s)', async (_, wrong) => {
    for (const isEditFirst of [true, false]) {
      user = crypto.randomUUID()
      await accounts.addUser(user)
      const [phone, laptop] = [device(), device()]
      const start = Date.now()
      const choices = await chooseBoth(phone)
      await syncAll(phone, laptop)
      setTime(start + 1000 + wrong)
      await saveOverride(laptop, m2, 'N', { text: "R B' R' B2 B'", isSetup: true })
      vi.useRealTimers()
      if (isEditFirst) await syncAll(laptop)
      await undoAll(phone, choices)
      await syncAll(phone, laptop, phone)
      for (const db of [phone, laptop]) expect(await stored(db, m2, 'N')).toEqual({ text: "R B' R' B2 B'" })
    }
  })

  test('an edit that has arrived is not undone, and neither is one that came between two choices', async () => {
    const [phone, laptop] = [device(), device()]
    const first = await takeOver(phone, m2, 'N', N_TURNED)
    await syncAll(phone, laptop)
    setTime(Date.now() + 1000)
    // The same alg again: this is the user's choice too.
    await saveOverride(laptop, m2, 'N', { text: N_TURNED, isSetup: false })
    await syncAll(laptop, phone)
    setTime(Date.now() + 1000)
    const second = await takeOver(phone, m2, 'N', N_STILL)
    const left = (await takeBack(phone, second))([first, second])
    expect(left).toEqual([first])
    expect(await stored(phone, m2, 'N')).toEqual({ text: N_TURNED })
    expect((await takeBack(phone, first))(left)).toEqual([])
    expect(await stored(phone, m2, 'N')).toEqual({ text: N_TURNED })
  })
})

test('the lessons name the buttons as they are', () => {
  for (const [language, texts, quote] of [['en', en, (text: string) => `"${text}"`], ['bg', bg, (text: string) => `„${text}“`]] as const) {
    const textOf = (id: string, chapter: string) => {
      const { all, tips } = getLesson(id, language)!
      return JSON.stringify([...all, ...tips].find((one) => one.id === chapter)!.blocks).replaceAll('\\"', '"')
    }
    for (const [id, tip] of [['edge/op', 'tip-jperm'], ['edge/m2', 'tip-algs'], ['corner/orozco', 'tip-dface']]) {
      expect(textOf(id, tip)).toContain(quote(texts.learn.use))
      expect(textOf(id, tip)).toContain(texts.learn.algs)
    }
    for (const [id, chapter] of [['edge/op', 'setups'], ['corner/op', 'setups'], ['edge/m2', 'slice']]) {
      expect(textOf(id, chapter)).toContain(`{"kind":"bold","text":"${texts.nav.train}"}`)
      expect(textOf(id, chapter)).toContain(quote(texts.train.next))
    }
  }
})
