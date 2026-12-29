import { createBrowserRouter, Navigate } from 'react-router'
import { RouterProvider } from 'react-router/dom'
import { CasePage } from './learn/CasePage.tsx'
import { CommImportPage } from './learn/CommImportPage.tsx'
import { FailsPage } from './learn/FailsPage.tsx'
import { GuidePage } from './learn/GuidePage.tsx'
import { LearnPage, NotationPage } from './learn/LearnPage.tsx'
import { LessonPage } from './learn/LessonPage.tsx'
import { LettersPage } from './learn/LettersPage.tsx'
import { OldGuide, OldSolves, PathCasePage, PathPage } from './learn/PathPage.tsx'
import { CardSettingsPage } from './pages/CardSettingsPage.tsx'
import { HomePage } from './pages/HomePage.tsx'
import { NotFoundPage } from './pages/placeholders.tsx'
import {
  ActiveMethodsPage,
  LearningPage,
  LetterSchemePage,
  OrientationPage,
} from './pages/settingsDetails.tsx'
import { AboutPage } from './pages/AboutPage.tsx'
import { SettingsPage } from './pages/SettingsPage.tsx'
import { LoginPage } from './pages/LoginPage.tsx'
import { SetupPage } from './pages/SetupPage.tsx'
import { WelcomePage } from './pages/WelcomePage.tsx'
import { ImportPage } from './pairs/ImportPage.tsx'
import { PairsPage } from './pairs/PairsPage.tsx'
import { ComparePage } from './solves/ComparePage.tsx'
import { SolvePage } from './solves/SolvePage.tsx'
import { DrillPage, DrillSessionPage } from './review/DrillPage.tsx'
import { ReviewPage } from './review/ReviewPage.tsx'
import { HistoryPage } from './scramble/HistoryPage.tsx'
import { MbldPage } from './scramble/MbldPage.tsx'
import { ScramblePage } from './scramble/ScramblePage.tsx'
import { followPlaces, preparePlaces } from './shell/place.ts'
import { followOwner } from './shell/placeOwner.ts'
import { Root } from './shell/Root.tsx'
import { Shell } from './shell/Shell.tsx'
import { DrillPage as TrainDrillPage, OldAddress } from './train/DrillPage.tsx'
import { ChoicePage, TrainPage } from './train/TrainPage.tsx'

const OLD_TRAIN = ['session', 'specials', 'specials/session', 'lists/:list', 'specials/lists/:list']

// Reopened on the welcome page: Home decides again, because someone may be waiting for a code by now.
if (/^\/welcome\/?$/.test(location.pathname)) history.replaceState(null, '', '/')
preparePlaces()

const router = createBrowserRouter([
  {
    element: <Root />,
    children: [
      { path: '/welcome', element: <WelcomePage /> },
      { path: '/login', element: <LoginPage /> },
      { path: '/setup/:step?', element: <SetupPage /> },
      { path: '/review', element: <ReviewPage /> },
      { path: '/drill/cards', element: <DrillSessionPage /> },
      { path: '/train/:type/:method', element: <TrainDrillPage /> },
      // 3-style and Orozco have a choice before their drill.
      { path: '/train/:type/orozco/session', element: <TrainDrillPage method="orozco" /> },
      { path: '/train/:type/3style/session', element: <TrainDrillPage method="3style" /> },
      ...OLD_TRAIN.filter((path) => path !== 'session').map((path) => ({ path: `/train/:type/3style/${path}`, element: <OldAddress method="3style" /> })),
      ...OLD_TRAIN.map((path) => ({ path: `/train/:type/:method/${path}`, element: <OldAddress /> })),
      {
        element: <Shell />,
        children: [
          { path: '/', element: <HomePage /> },
          // One route, so that the list stays as it is while its pairs are opened next to it.
          { path: '/pairs/:pair?', element: <PairsPage /> },
          { path: '/pairs/import', element: <ImportPage /> },
          { path: '/drill', element: <DrillPage /> },
          { path: '/learn', element: <LearnPage /> },
          { path: '/learn/path', element: <Navigate to="/learn" replace /> },
          { path: '/learn/path/:step', element: <PathPage /> },
          { path: '/learn/path/:step/compare', element: <ComparePage /> },
          { path: '/learn/path/:step/:letters', element: <PathCasePage /> },
          { path: '/learn/path/solves/:number', element: <SolvePage /> },
          { path: '/learn/start', element: <OldGuide /> },
          { path: '/learn/multiblind', element: <GuidePage key="multiblind" name="multiblind" /> },
          { path: '/learn/bigblind', element: <GuidePage key="bigblind" name="bigblind" /> },
          { path: '/learn/fails', element: <FailsPage /> },
          { path: '/learn/solves', element: <OldSolves /> },
          { path: '/learn/solves/:number', element: <OldSolves /> },
          { path: '/learn/letters', element: <LettersPage /> },
          { path: '/learn/notation', element: <NotationPage /> },
          { path: '/learn/:type/:method', element: <LessonPage /> },
          { path: '/learn/:type/:method/import', element: <CommImportPage /> },
          { path: '/learn/:type/:method/:letters', element: <CasePage /> },
          { path: '/train', element: <TrainPage /> },
          { path: '/train/:type/orozco', element: <ChoicePage method="orozco" /> },
          { path: '/train/:type/3style', element: <ChoicePage method="3style" /> },
          { path: '/scramble', element: <ScramblePage /> },
          { path: '/scramble/mbld', element: <MbldPage /> },
          { path: '/scramble/history', element: <HistoryPage /> },
          { path: '/settings', element: <SettingsPage /> },
          { path: '/settings/letters', element: <LetterSchemePage /> },
          { path: '/settings/methods', element: <ActiveMethodsPage /> },
          { path: '/settings/learning', element: <LearningPage /> },
          { path: '/settings/orientation', element: <OrientationPage /> },
          { path: '/settings/cards', element: <CardSettingsPage /> },
          { path: '/about', element: <AboutPage /> },
          { path: '*', element: <NotFoundPage withLogo /> },
        ],
      },
    ],
  },
])
followPlaces(router)
followOwner()

export default function App() {
  return <RouterProvider router={router} />
}
