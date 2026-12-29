// What a login with another address removes from the device, and what the answer to that question was about.
import type { Database } from '../data/db.ts'

export type OtherData = {
  /** The address of the account that the data belongs to. Empty if it is not known. */
  owner: string
  /** Changes that are in no account. All entries, if the account they were saved in is gone. */
  unsent: number
  /** Something here is in the owner's account too. */
  hasSaved: boolean
  /** Remembers "Continue" for exactly this data and the new address. Any change makes another one. */
  answer: string
}

/** The login would remove data without an answer for it. Without the address in the message, which may be logged. */
export class UnansweredError extends Error {
  readonly email: string

  constructor(email: string) {
    super('The device has data of another account')
    this.name = 'UnansweredError'
    this.email = email
  }
}

const normalize = (email: string) => email.trim().toLowerCase()

/** 53 bits (cyrb53). `crypto.subtle` would end the transaction that this is needed in. */
function hash(text: string) {
  let [a, b] = [0xdeadbeef, 0x41c6ce57]
  for (let i = 0; i < text.length; i++) {
    const unit = text.charCodeAt(i)
    a = Math.imul(a ^ unit, 2654435761)
    b = Math.imul(b ^ unit, 1597334677)
  }
  a = Math.imul(a ^ (a >>> 16), 2246822507) ^ Math.imul(b ^ (b >>> 13), 3266489909)
  b = Math.imul(b ^ (b >>> 16), 2246822507) ^ Math.imul(a ^ (a >>> 13), 3266489909)
  return (4294967296 * (2097151 & b) + (a >>> 0)).toString(36)
}

/**
 * `null` if the device is not tied to an account, or if nothing would be lost. `email`: the new address.
 * For the address of the owner, only ask after the login was refused: then it belongs to a new account, and
 * the old one was deleted with everything in it.
 */
export function readOtherData(db: Database, email: string): Promise<OtherData | null> {
  return db.transaction('r', db.records, db.meta, async () => {
    const id = await db.getMeta<string>('owner')
    if (id === undefined) return null
    const owner = (await db.getMeta<string>('email')) ?? ''
    const isGone = normalize(owner) === normalize(email)
    // In the order of their keys.
    const records = await db.records.toArray()
    if (!records.some(({ deleted, dirty }) => !deleted || dirty)) return null
    const content = records.map(({ kind, id, data, deleted, updatedAt, dirty }) => [kind, id, data, deleted, updatedAt, dirty])
    return {
      owner,
      unsent: records.filter(({ deleted, dirty }) => dirty || (isGone && !deleted)).length,
      hasSaved: !isGone && records.some(({ deleted, dirty }) => !deleted && !dirty),
      answer: hash(JSON.stringify([id, normalize(email), content])),
    }
  })
}

/** Before the login, when only the address is known. */
export async function findOtherData(db: Database, email: string) {
  const other = await readOtherData(db, email)
  return other && normalize(other.owner) === normalize(email) ? null : other
}
