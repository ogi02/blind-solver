// The real database migrations in an embedded Postgres, standing in for Supabase.
import { PGlite } from '@electric-sql/pglite'
import type { Change, Remote, RemoteRecord } from '../sync/engine.ts'

const MIGRATIONS = import.meta.glob<string>('../../supabase/migrations/*.sql', {
  query: '?raw',
  import: 'default',
  eager: true,
})

/** Postgres reads the time from `Date`. Tests that move a device's clock must not move the server's. */
const RealDate = Date
async function withServerClock<T>(work: () => Promise<T>): Promise<T> {
  const deviceDate = globalThis.Date
  globalThis.Date = RealDate
  try {
    return await work()
  } finally {
    globalThis.Date = deviceDate
  }
}

/** The parts of Supabase that the migrations rely on, including its generous default rights. */
const SUPABASE = `
  create role anon nologin;
  create role authenticated nologin;
  create schema auth;
  create table auth.users (id uuid primary key);
  create function auth.uid() returns uuid language sql stable
    as $$ select nullif(current_setting('request.jwt.claim.sub', true), '')::uuid $$;
  grant usage on schema public, auth to anon, authenticated;
  grant execute on function auth.uid() to anon, authenticated;
  alter default privileges in schema public grant all on tables to anon, authenticated;
  alter default privileges in schema public grant all on functions to anon, authenticated;
`

export type FakeAccounts = Awaited<ReturnType<typeof createFakeAccounts>>

export async function createFakeAccounts() {
  const pg = await PGlite.create()
  await pg.exec(SUPABASE)
  for (const file of Object.keys(MIGRATIONS).sort()) await pg.exec(MIGRATIONS[file])

  /** Runs a query with the rights of this user, as the Supabase API does. `null` is not signed in. */
  const as = <T>(userId: string | null, query: string, parameters: unknown[] = []) =>
    withServerClock(() =>
      pg.transaction(async (tx) => {
        await tx.query(`select set_config('request.jwt.claim.sub', $1, true)`, [userId ?? ''])
        await tx.exec(`set local role ${userId ? 'authenticated' : 'anon'}`)
        return (await tx.query<T>(query, parameters)).rows
      }),
    )

  return {
    pg,
    as,
    addUser: (id: string) => pg.query('insert into auth.users values ($1)', [id]),
    push: (userId: string | null, changes: Change[]) =>
      as(userId, 'select public.push_records($1::jsonb)', [JSON.stringify(changes)]),
    pull: (userId: string | null, after: number, limit: number) =>
      as<RemoteRecord>(
        userId,
        `select kind, id, data, deleted, updated_at as "updatedAt", rev
         from public.records where rev > $1 order by rev limit $2`,
        [after, limit],
      ),
    remote(userId: string): Remote {
      return {
        push: async (changes) => void (await this.push(userId, changes)),
        pull: (after, limit) => this.pull(userId, after, limit),
      }
    },
  }
}
