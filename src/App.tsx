import { UpdateToast } from './pwa/UpdateToast.tsx'

export default function App() {
  return (
    <>
      <main className="mx-auto flex min-h-dvh max-w-[960px] flex-col justify-center gap-2 px-5 pt-[env(safe-area-inset-top)] pb-[env(safe-area-inset-bottom)]">
        <h1 className="text-2xl font-bold">Blind Learner</h1>
        <p className="text-muted">Learn and practise blindfolded cube solving.</p>
      </main>
      <UpdateToast />
    </>
  )
}
