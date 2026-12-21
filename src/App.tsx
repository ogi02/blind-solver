import { createBrowserRouter, RouterProvider } from 'react-router'
import { CardSettingsPage } from './pages/CardSettingsPage.tsx'
import { HomePage } from './pages/HomePage.tsx'
import { NotFoundPage, SectionPage } from './pages/placeholders.tsx'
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
import { DrillPage, DrillSessionPage } from './review/DrillPage.tsx'
import { ReviewPage } from './review/ReviewPage.tsx'
import { Root } from './shell/Root.tsx'
import { Shell } from './shell/Shell.tsx'

const router = createBrowserRouter([
  {
    element: <Root />,
    children: [
      { path: '/login', element: <LoginPage /> },
      { path: '/setup/:step?', element: <SetupPage /> },
      { path: '/review', element: <ReviewPage /> },
      { path: '/drill/cards', element: <DrillSessionPage /> },
      {
        element: <Shell />,
        children: [
          { path: '/', element: <HomePage /> },
          { path: '/learn', element: <SectionPage name="learn" /> },
          // One route, so that the list stays as it is while its pairs are opened next to it.
          { path: '/pairs/:pair?', element: <PairsPage /> },
          { path: '/pairs/import', element: <ImportPage /> },
          { path: '/drill', element: <DrillPage /> },
          { path: '/train', element: <SectionPage name="train" /> },
          { path: '/scramble', element: <SectionPage name="scramble" /> },
          { path: '/settings', element: <SettingsPage /> },
          { path: '/settings/letters', element: <LettersPage /> },
          { path: '/settings/methods', element: <ActiveMethodsPage /> },
          { path: '/settings/learning', element: <LearningPage /> },
          { path: '/settings/buffers', element: <BuffersPage /> },
          { path: '/settings/order', element: <OrderPage /> },
          { path: '/settings/orientation', element: <OrientationPage /> },
          { path: '/settings/cards', element: <CardSettingsPage /> },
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
