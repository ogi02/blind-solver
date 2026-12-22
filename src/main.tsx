import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import './index.css'
import App from './App.tsx'
import { startI18n } from './i18n/index.ts'
import { db } from './data/db.ts'
import { removeInvalidOverrides } from './methods/cases.ts'
import { userStore } from './settings/store.ts'
import { account } from './sync/account.ts'
import { startTheme } from './theme.ts'

startTheme()
startI18n()
account.start()

// Normally takes milliseconds. If the database is blocked or hangs, the app still opens.
const giveUp = new Promise((resolve) => setTimeout(resolve, 2_000))
const cleanUp = removeInvalidOverrides(db, ['corner/op']).catch(() => {})
await Promise.race([Promise.all([userStore.start().catch(() => {}), account.ready, cleanUp]), giveUp])

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>,
)
