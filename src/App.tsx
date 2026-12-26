import {
  lazy,
  Suspense,
  useCallback,
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
  type CSSProperties,
} from 'react'
import { Lightbulb } from 'lucide-react'
import { defaults, validated, labs, labIds, type LabId, type Params } from './lab/catalog'
import { parseHash, hashFor, type Route, type Tab } from './lab/location'
import { useSimulation } from './lab/useSimulation'
import { Chart } from './components/Chart'
import { Controls } from './components/Controls'
import { Sidebar } from './components/Sidebar'
import { Header } from './components/Header'
import { Help, Preferences } from './components/Preferences'
import { usePlayback } from './components/Transport'
import { finishes, type Theme } from './styles/palette'

const Lessons = lazy(() => import('./components/Lessons'))
function usePreference<T>(key: string, fallback: T, valid: (value: T) => boolean) {
  const [value, update] = useState<T>(() => {
    try {
      const item = localStorage.getItem(key)
      if (item !== null) {
        const v = JSON.parse(item)
        if (valid(v)) return v
      }
    } catch {
      /* Keep the app usable without permission for local storage. */
    }
    return fallback
  })
  useEffect(() => {
    try {
      localStorage.setItem(key, JSON.stringify(value))
    } catch {
      /* Session-only preference */
    }
  }, [value, key])
  return [value, update] as const
}
function useMedia(query: string) {
  const [matches, set] = useState(() => matchMedia(query).matches)
  useEffect(() => {
    const q = matchMedia(query)
    const onChange = () => set(q.matches)
    q.addEventListener('change', onChange)
    return () => q.removeEventListener('change', onChange)
  }, [query])
  return matches
}
interface WorkspaceProps {
  route: Route
  update: (r: Route, replace: boolean) => void
  theme: Theme
  toggleTheme: () => void
  motion: boolean
  finish: number
  auto: boolean
  covered: boolean
  hidden: boolean
  showNav: () => void
}
function Workspace(props: WorkspaceProps) {
  const { route, theme, update } = props
  const { id, params, tab } = route
  const { experiment: exp, error, pending } = useSimulation(id, params)
  const player = usePlayback(
    id,
    tab === 'lab' && !!exp && !props.covered,
    props.auto && route.progress === undefined && id !== 'ber',
    route.progress ?? (id === 'ber' ? params.eb / 16 : undefined),
  )
  const { toggle, seek, progress } = player
  const lastPosition = useRef(route.progress)
  useEffect(() => {
    if (route.progress !== undefined && lastPosition.current !== route.progress) seek(route.progress)
    lastPosition.current = route.progress
  }, [route.progress, seek])
  useEffect(() => {
    if (!exp || tab !== 'lab' || props.covered) return
    function key(e: KeyboardEvent) {
      if (
        e.ctrlKey ||
        e.altKey ||
        e.metaKey ||
        e.defaultPrevented ||
        document.querySelector('dialog[open]')
      )
        return
      if ((e.target as HTMLElement)?.closest('input,select,button,textarea,[contenteditable]')) return
      if (e.code === 'Space') {
        e.preventDefault()
        toggle()
      }
      if (e.key === 'ArrowRight' || e.key === 'ArrowLeft') {
        const { min, max, step } = exp!.sim.clock
        e.preventDefault()
        seek(progress.current + ((e.key === 'ArrowRight' ? 1 : -1) * step) / (max - min))
      }
    }
    document.addEventListener('keydown', key)
    return () => document.removeEventListener('keydown', key)
  }, [exp, tab, toggle, seek, progress, props.covered])
  const change = useCallback(
    (v: Params) => {
      const next = { ...params, ...v }
      if (id === 'signals' && v.analog === 0 && !next.samples) next.samples = 1
      const newValues = validated(id, next)
      if (Object.keys(newValues).some((k) => newValues[k] !== params[k]))
        update({ id, params: newValues, tab }, true)
    },
    [id, params, tab, update],
  )
  const { subscribe, setPosition } = player
  useEffect(() => {
    if (id !== 'ber' || tab !== 'lab') return
    if (Math.round(progress.current * 16) !== params.eb) setPosition(params.eb / 16)
    let selected = params.eb
    return subscribe((t) => {
      const eb = Math.round(t * 16)
      if (eb !== selected) {
        selected = eb
        change({ eb })
      }
    })
  }, [tab, id, params.eb, progress, subscribe, setPosition, change])
  function switchTab(next: Tab) {
    if (tab !== next) update({ id, tab: next, params }, false)
  }
  function apply(changes: Params, focus?: number) {
    const next = validated(id, { ...defaults(id), ...changes })
    const progress = tab === 'example' ? (id === 'ber' ? next.eb / 16 : (focus ?? 0.16)) : undefined
    update({ id, tab: 'lab', params: next, progress }, false)
    if (progress !== undefined) player.seek(progress)
  }
  return (
    <main className="workspace" id="workspace">
      <Header
        {...props}
        exp={exp}
        pending={pending}
        id={id}
        player={player}
        tab={tab}
        switchTab={switchTab}
      />
      {tab === 'lab' ? (
        <>
          <div className="desk" key={id} data-lab={id}>
            {exp ? (
              <Chart slot="main" exp={exp} player={player} theme={theme} change={change} />
            ) : (
              <section className="glass main loading" role="status">
                {error || '准备仿真…'}
              </section>
            )}
            <Controls
              key={id}
              id={id}
              params={params}
              change={change}
              reset={() => {
                update({ id, tab, params: defaults(id) }, true)
                if (id !== 'ber') player.setPosition(0)
              }}
            />
            {exp && (
              <>
                <Chart slot="secondary" exp={exp} player={player} theme={theme} change={change} />
                <Chart slot="detail" exp={exp} player={player} theme={theme} change={change} />
              </>
            )}
          </div>
          {exp && (
            <section className="glass observations">
              <div className="readings">
                {exp.sim.readings.map(([key, value]) => (
                  <div key={key}>
                    <span>{key}</span>
                    <strong>{value}</strong>
                  </div>
                ))}
              </div>
              <p>
                <Lightbulb size={18} />
                {exp.sim.note}
              </p>
            </section>
          )}
          {error && exp && <p role="alert">{error}</p>}
        </>
      ) : (
        <Suspense fallback={<section className="glass loading">正在载入课程…</section>}>
          <Lessons id={id} tab={tab} params={params} apply={apply} />
        </Suspense>
      )}
    </main>
  )
}

export default function App() {
  const initialHash = useRef(location.hash)
  const [route, setRoute] = useState(() => parseHash(initialHash.current))
  const [theme, setTheme] = usePreference<Theme>(
    'signal.theme',
    'dark',
    (v) => v === 'dark' || v === 'light',
  )
  const [lockedFinish, setFinish] = usePreference<number>(
    'signal.finish',
    0,
    (v) => Number.isInteger(v) && !!finishes[v],
  )
  const [rotate, setRotate] = usePreference<boolean>(
    'signal.autoFinish',
    true,
    (v) => typeof v === 'boolean',
  )
  const finish = rotate
    ? (labIds.indexOf(route.id) + finishes.length - 2) % finishes.length
    : lockedFinish
  const [animate, setAnimate] = usePreference<boolean>(
    'signal.motion',
    true,
    (v) => typeof v === 'boolean',
  )
  const [collapsed, collapse] = useState(false),
    [drawer, openDrawer] = useState(false)
  const [dialog, open] = useState<'help' | 'prefs' | null>(null)
  const [searchFocus, focus] = useState(0)
  const small = useMedia('(max-width: 1100px)')
  const reduced = useMedia('(prefers-reduced-motion: reduce)')
  const motion = animate && !reduced
  const hidden = small ? !drawer : collapsed
  const paramsById = useRef<Partial<Record<LabId, Params>>>({})
  // iPadOS rate limits history writes. Render immediately but update the URL
  // after the drag settles. Flush before internal navigation to preserve Back.
  const historyWrite = useRef<{ timer: number; hash: string; original: string } | undefined>(undefined)
  const finishHistoryWrite = useCallback((flush: boolean) => {
    const job = historyWrite.current
    if (!job) return
    window.clearTimeout(job.timer)
    historyWrite.current = undefined
    // The URL changes before hashchange is dispatched. On a busy device our
    // timer may run in that gap. Never overwrite a newly selected experiment.
    if (flush && location.hash === job.original && location.hash !== job.hash)
      history.replaceState(null, '', job.hash)
  }, [])
  const update = useCallback(
    (next: Route, replace: boolean) => {
      const hash = hashFor(next)
      finishHistoryWrite(!replace)
      if (location.hash !== hash) {
        if (replace)
          historyWrite.current = {
            hash,
            original: location.hash,
            timer: window.setTimeout(() => finishHistoryWrite(true), 320),
          }
        else history.pushState(null, '', hash)
      }
      setRoute(next)
      if (!replace) window.scrollTo({ top: 0, behavior: 'instant' })
    },
    [finishHistoryWrite],
  )
  useEffect(() => {
    paramsById.current[route.id] = route.params
    document.title = labs[route.id].title + ' · SignalLab 信号与通信实验室'
  }, [route.id, route.params])
  useEffect(() => {
    document.documentElement.dataset.theme = theme
    document.documentElement.dataset.motion = String(motion)
    document
      .querySelector('meta[name=theme-color]')
      ?.setAttribute('content', theme === 'dark' ? '#0e1421' : '#eff4fb')
  }, [motion, theme])
  useLayoutEffect(() => {
    function onPageHide() {
      finishHistoryWrite(true)
    }
    function cancelWrite() {
      finishHistoryWrite(false)
    }
    function onHash() {
      cancelWrite()
      setRoute(parseHash(location.hash))
      openDrawer(false)
      open(null)
    }
    function key(e: KeyboardEvent) {
      if (document.querySelector('dialog[open]')) return
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault()
        collapse(false)
        openDrawer(true)
        focus((v) => v + 1)
      }
      if (e.key === 'Escape') openDrawer(false)
    }
    window.addEventListener('pagehide', onPageHide)
    window.addEventListener('hashchange', onHash)
    window.addEventListener('popstate', cancelWrite)
    window.addEventListener('keydown', key)
    // An anchor can change between the initial React read and this subscription.
    if (location.hash !== initialHash.current) onHash()
    return () => {
      finishHistoryWrite(false)
      window.removeEventListener('pagehide', onPageHide)
      window.removeEventListener('hashchange', onHash)
      window.removeEventListener('popstate', cancelWrite)
      window.removeEventListener('keydown', key)
    }
  }, [finishHistoryWrite])
  useEffect(() => {
    openDrawer(false)
  }, [small])
  useEffect(() => {
    if (small && drawer) {
      document.body.classList.add('nav-locked')
      return () => document.body.classList.remove('nav-locked')
    }
  }, [drawer, small])
  const toggleTheme = () => setTheme(theme === 'dark' ? 'light' : 'dark')
  const [, , , , violet, back] = finishes[finish].hex
  return (
    <div
      className={'shell' + (hidden ? ' collapsed' : '') + (small ? ' tablet' : '')}
      data-theme={theme}
      style={{ '--beam': back, '--glow': violet } as CSSProperties}
    >
      <div className="atmosphere" aria-hidden />
      {small && drawer && (
        <button
          type="button"
          className="shade"
          aria-label="关闭实验导航"
          onClick={() => openDrawer(false)}
        />
      )}
      <Sidebar
        id={route.id}
        hidden={hidden}
        searchFocus={searchFocus}
        dynamic={small}
        select={(id) => {
          openDrawer(false)
          if (id !== route.id || route.tab !== 'lab')
            update({ id, tab: 'lab', params: paramsById.current[id] ?? defaults(id) }, false)
        }}
        collapse={() => (small ? openDrawer(false) : collapse(true))}
        openHelp={() => open('help')}
        openSettings={() => open('prefs')}
      />
      <div className="page" inert={small && drawer}>
        <Workspace
          key={route.id}
          route={route}
          update={update}
          theme={theme}
          toggleTheme={toggleTheme}
          finish={finish}
          motion={motion}
          auto={!reduced}
          covered={!!dialog || (small && drawer)}
          hidden={hidden}
          showNav={() => (small ? openDrawer(true) : collapse(false))}
        />
      </div>
      {dialog === 'help' && <Help close={() => open(null)} />}
      {dialog === 'prefs' && (
        <Preferences
          finish={finish}
          theme={theme}
          motion={motion}
          reduced={reduced}
          toggleMotion={() => setAnimate(!animate)}
          onFinish={(value) => {
            setRotate(false)
            setFinish(value)
          }}
          rotate={rotate}
          onRotate={() => {
            setFinish(finish)
            setRotate(!rotate)
          }}
          toggleTheme={toggleTheme}
          close={() => open(null)}
        />
      )}
    </div>
  )
}
