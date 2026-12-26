import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import './index.css'
import App from './App.tsx'
import { startI18n } from './i18n/index.ts'
import { db } from './data/db.ts'
import { watchRealData } from './data/protect.ts'
import { removeInvalidOverrides } from './methods/cases.ts'
import { deviceStore, userStore } from './settings/store.ts'
import { account } from './sync/account.ts'
import { startTheme } from './theme.ts'

startTheme()
startI18n()

// Normally takes milliseconds. If the database is blocked or hangs, the app still opens.
const giveUp = new Promise((resolve) => setTimeout(resolve, 2_000))
// Before the first sync, so that a pull cannot bring a valid alg between reading and deleting.
await Promise.race([removeInvalidOverrides(db, ['corner/op']).catch(() => {}), giveUp])
watchRealData(db, deviceStore, navigator.storage)
// The settings come before the first sync: they store the default methods of people who used the app before.
const settingsReady = userStore.start(deviceStore.get().setupDone).catch(() => {})
void settingsReady.then(() => account.start())
await Promise.race([Promise.all([settingsReady, account.ready]), giveUp])

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>,
)
