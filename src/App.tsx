import './styles/App.css'
import MainPage from './components/mainPage/mainPage'
import TaskPanel from './components/task_panel/taskPanel'
import backgroundStyles from './components/backgroundScene/backgroundScene.module.scss'
import officeLandscape from './assets/late-night-office-landscape.webp'
import officePortrait from './assets/late-night-office-portrait.webp'
import { playClickSound } from './components/folder/clickSound'
import Header from './components/header/header'
import CustomCursor from './components/customCursor/customCursor'
import { Component, lazy, Suspense, useCallback, useState, useSyncExternalStore, type ReactNode } from 'react'

const BackgroundScene = lazy(() => import('./components/backgroundScene/backgroundScene'))
const backgroundFallback = <div className={backgroundStyles.scene} aria-hidden="true" />
const staticBackdropQuery = window.matchMedia('(max-width: 600px), (hover: none) and (pointer: coarse)')

function subscribeToBackdropChange(onChange: () => void) {
  staticBackdropQuery.addEventListener('change', onChange)
  return () => staticBackdropQuery.removeEventListener('change', onChange)
}

function getStaticBackdrop() {
  return staticBackdropQuery.matches
}

class SceneErrorBoundary extends Component<
  { children: ReactNode; onError: () => void },
  { failed: boolean }
> {
  state = { failed: false }

  static getDerivedStateFromError() {
    return { failed: true }
  }

  componentDidCatch() {
    this.props.onError()
  }

  render() {
    return this.state.failed ? backgroundFallback : this.props.children
  }
}

export type HeaderItemId =
  | 'experience'
  | 'projects'
  | 'education'
  | 'skills'
  | 'contacts'

function App() {
  const [headerItemToOpen, setHeaderItemToOpen] = useState<HeaderItemId | null>(null)
  const [desktopReady, setDesktopReady] = useState(false)
  const [downloadProgress, setDownloadProgress] = useState<number | undefined>(0)
  const showStaticBackdrop = useSyncExternalStore(subscribeToBackdropChange, getStaticBackdrop)
  const finishLoading = useCallback(() => {
    setDownloadProgress(100)
    setDesktopReady(true)
  }, [])

  return (
    <>
      <div className='portfolio-container' inert={!showStaticBackdrop && !desktopReady}>
        <Header onItemClick={setHeaderItemToOpen} />
        {showStaticBackdrop ? (
          <picture className={backgroundStyles.scene} aria-hidden="true" onClick={playClickSound}>
            <source media="(orientation: landscape)" srcSet={officeLandscape} />
            <img className={backgroundStyles.scene__photo} src={officePortrait} alt="" fetchPriority="high" />
          </picture>
        ) : (
          <SceneErrorBoundary onError={() => setDesktopReady(true)}>
            <Suspense fallback={backgroundFallback}>
              <BackgroundScene onReady={finishLoading} onProgress={setDownloadProgress} />
            </Suspense>
          </SceneErrorBoundary>
        )}
        <main>
          < MainPage headerItemToOpen={headerItemToOpen} onHeaderItemHandled = {()=> setHeaderItemToOpen(null)} />
          < TaskPanel />
        </main>
        <CustomCursor />
      </div>
      {!showStaticBackdrop && (
        <div className="desktop-loading" aria-hidden={desktopReady} lang="ru">
          <div className="desktop-loading__content">
            <p className="desktop-loading__title" role="status">Загружаю рабочий стол</p>
            <div
              className="desktop-loading__progress"
              role="progressbar"
              aria-label="Загрузка модели"
              aria-valuenow={downloadProgress}
            >
              <span
                className="desktop-loading__fill"
                style={downloadProgress === undefined ? undefined : { width: `${downloadProgress}%` }}
              />
            </div>
            <p className="desktop-loading__percentage" aria-hidden="true">
              {downloadProgress !== undefined && `${downloadProgress}%`}
            </p>
          </div>
        </div>
      )}
    </>
  )
}

export default App
