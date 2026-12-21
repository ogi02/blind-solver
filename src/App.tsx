import { createBrowserRouter, RouterProvider } from 'react-router'
import { HomePage, NotFoundPage, SectionPage } from './pages/placeholders.tsx'
import {
  ActiveMethodsPage,
  BuffersPage,
  LearningPage,
  LettersPage,
  OrderPage,
  OrientationPage,
} from './pages/settingsDetails.tsx'
import { AboutPage } from './pages/AboutPage.tsx'
import { SettingsPage } from './pages/SettingsPage.tsx'
import { LoginPage } from './pages/LoginPage.tsx'
import { SetupPage } from './pages/SetupPage.tsx'
import { ImportPage } from './pairs/ImportPage.tsx'
import { PairsPage } from './pairs/PairsPage.tsx'
import { Root } from './shell/Root.tsx'
import { Shell } from './shell/Shell.tsx'

const router = createBrowserRouter([
  {
    element: <Root />,
    children: [
      { path: '/login', element: <LoginPage /> },
      { path: '/setup/:step?', element: <SetupPage /> },
      {
        element: <Shell />,
        children: [
          { path: '/', element: <HomePage /> },
          { path: '/learn', element: <SectionPage name="learn" /> },
          // One route, so that the list stays as it is while its pairs are opened next to it.
          { path: '/pairs/:pair?', element: <PairsPage /> },
          { path: '/pairs/import', element: <ImportPage /> },
          { path: '/train', element: <SectionPage name="train" /> },
          { path: '/scramble', element: <SectionPage name="scramble" /> },
          { path: '/settings', element: <SettingsPage /> },
          { path: '/settings/letters', element: <LettersPage /> },
          { path: '/settings/methods', element: <ActiveMethodsPage /> },
          { path: '/settings/learning', element: <LearningPage /> },
          { path: '/settings/buffers', element: <BuffersPage /> },
          { path: '/settings/order', element: <OrderPage /> },
          { path: '/settings/orientation', element: <OrientationPage /> },
          { path: '/about', element: <AboutPage /> },
          { path: '*', element: <NotFoundPage /> },
        ],
      },
    ],
  },
])

export default function App() {
  return <RouterProvider router={router} />
}
