import './styles/App.css'
import MainPage, { type WindowOpenRequest } from './components/mainPage/mainPage'
import TaskPanel from './components/task_panel/taskPanel'
import backgroundStyles from './components/backgroundScene/backgroundScene.module.scss'
import ScenePhoto from './components/backgroundScene/scenePhoto'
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

export type DesktopTheme = 'dark' | 'light'

function App() {
  const [windowToOpen, setWindowToOpen] = useState<WindowOpenRequest | null>(null)
  const [desktopReady, setDesktopReady] = useState(false)
  const [downloadProgress, setDownloadProgress] = useState<number | undefined>(0)
  const [theme, setTheme] = useState<DesktopTheme>(() => {
    try {
      return localStorage.getItem('portfolio_theme') === 'light' ? 'light' : 'dark'
    } catch {
      return 'dark'
    }
  })
  const showStaticBackdrop = useSyncExternalStore(subscribeToBackdropChange, getStaticBackdrop)
  const clearWindowRequest = useCallback(() => setWindowToOpen(null), [])
  const finishLoading = useCallback(() => {
    setDownloadProgress(100)
    setDesktopReady(true)
  }, [])

  function openTerminal(origin: WindowOpenRequest['origin']) {
    setWindowToOpen({ id: 'terminal', origin })
  }

  function toggleTheme() {
    const nextTheme = theme === 'light' ? 'dark' : 'light'
    setTheme(nextTheme)

    try {
      localStorage.setItem('portfolio_theme', nextTheme)
    } catch {
      // Тема остается активной на открытой странице.
    }
  }

  return (
    <>
      <div className='portfolio-container' data-theme={theme} inert={!showStaticBackdrop && !desktopReady}>
        <Header onItemClick={(id) => setWindowToOpen({ id })} />
        {showStaticBackdrop ? (
          <ScenePhoto theme={theme} />
        ) : (
          <SceneErrorBoundary onError={() => setDesktopReady(true)}>
            <Suspense fallback={backgroundFallback}>
              <BackgroundScene theme={theme} onReady={finishLoading} onProgress={setDownloadProgress} onMonitorClick={openTerminal} />
            </Suspense>
          </SceneErrorBoundary>
        )}
        <main>
          <MainPage windowToOpen={windowToOpen} onWindowRequestHandled={clearWindowRequest} />
          <TaskPanel
            theme={theme}
            onToggleTheme={toggleTheme}
            showTerminalShortcut={showStaticBackdrop}
            onOpenTerminal={openTerminal}
          />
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
