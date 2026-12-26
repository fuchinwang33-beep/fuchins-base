import { useEffect, useRef, useState, type KeyboardEvent } from 'react'
import { ChevronDown, CircleHelp, PanelLeft, Search, X } from 'lucide-react'
import { labs, groups, labIds, type LabId } from '../lab/catalog'

const icons: Record<LabId, string> = {
  signals: 'M2 12C5 12 5 5 9 5S14 19 18 19Q21 19 22 12M5 12v-3m6 3V7m6 5v6',
  convolution: 'M2 18L7 5L13 18ZM10 18L16 5L22 18Z',
  series: 'M2 9Q5 4 8 9T14 9T20 9L22 8M2 15Q5 10 8 15T14 15T20 15L22 14',
  fourier: 'M3 18V9m4 9V5m5 13V11m4 7V7m5 11v-5M2 21h20',
  laplace: 'M12 2v20M2 12h20M4.5 4.5l4 4m0-4-4 4m0 7 4 4m0-4-4 4M19 7a2 2 0 1 1-4 0a2 2 0 1 1 4 0',
  z: 'M12 2v20M2 12h20M20 12a8 8 0 1 1-16 0a8 8 0 0 1 16 0M14.5 7.5l2 2m0-2-2 2',
  sampling: 'M2 19h20M4 18V9m5 9V5m6 13v-8m5 8v-4M3 9h2M8 5h2m4 5h2m3 4h2',
  fft: 'M2 15l5-9 5 12 5-12 5 9M3 20l18-16M3 4l18 16',
  filter: 'M2 5h20L15 13v6l-6 2v-8Z',
  am: 'M2 12Q6 6 7 12T10 12T13 12T16 12T19 12L22 12M2 8Q12-2 22 8M2 16Q12 26 22 16',
  fm: 'M2 12C3 2 4 2 5 12S7 22 8 12S10 2 11 12S14 22 16 12S20 2 22 12',
  bpsk: 'M2 12h20M12 4v16M7 12a1.5 1.5 0 1 1-3 0a1.5 1.5 0 1 1 3 0m13 0a1.5 1.5 0 1 1-3 0a1.5 1.5 0 1 1 3 0',
  qpsk: 'M2 12h20M12 2v20M5 6h2m10 0h2m-2 12h2M5 18h2',
  qam16:
    'M4 4h1m4 0h1m4 0h1m4 0h1M4 9h1m4 0h1m4 0h1m4 0h1M4 15h1m4 0h1m4 0h1m4 0h1M4 20h1m4 0h1m4 0h1m4 0h1',
  qam64: 'M3 3h18v18H3ZM3 9h18M3 15h18M9 3v18M15 3v18',
  ofdm: 'M3 7l9-4 9 4-9 4ZM3 12l9 4 9-4M3 17l9 4 9-4',
  awgn: 'M2 12l2 2 2-6 3 10 2-14 3 16 3-13 2 8 3-4',
  rayleigh: 'M3 8q3-7 5 7t4-3 4 1 5-6',
  constellation:
    'M12 2v20M2 12h20M6 5h.1M4 8h.1M8 7h.1M17 7h.1M20 5h.1M17 17h.1M19 19h.1M5 16h.1M8 18h.1',
  eye: 'M2 12Q12-3 22 12Q12 27 2 12ZM15.5 12a3.5 3.5 0 1 1-7 0a3.5 3.5 0 1 1 7 0',
  ber: 'M3 3v18h18M6 6q8 1 13 12M6 10q5 2 8 8',
}
function LabIcon({ id }: { id: LabId }) {
  return (
    <svg
      aria-hidden
      width="19"
      height="19"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.75"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      <path d={icons[id]} />
    </svg>
  )
}

interface Props {
  id: LabId
  select: (id: LabId) => void
  collapse: () => void
  openHelp: () => void
  openSettings: () => void
  hidden: boolean
  searchFocus: number
  dynamic: boolean
}
export function Sidebar({
  id,
  select,
  collapse,
  openHelp,
  openSettings,
  hidden,
  searchFocus,
  dynamic,
}: Props) {
  const [closed, setClosed] = useState<number[]>([])
  const [query, filter] = useState('')
  const input = useRef<HTMLInputElement>(null),
    nav = useRef<HTMLElement>(null)
  const term = query.trim().toLowerCase().replaceAll(' ', '')
  const matching = labIds.filter((key) => {
    const spec = labs[key]
    return [key, spec.title, spec.short, spec.english, spec.keywords]
      .join(' ')
      .toLowerCase()
      .replaceAll(' ', '')
      .includes(term)
  })
  const handledFocus = useRef(0)
  useEffect(() => {
    if (searchFocus > handledFocus.current && !hidden) {
      handledFocus.current = searchFocus
      input.current?.focus()
      input.current?.select()
    }
  }, [searchFocus, hidden])
  useEffect(() => {
    const index = groups.findIndex((g) => g.labs.some((key) => key === id))
    setClosed((prev) => prev.filter((k) => k !== index))
    if (!hidden && !term) {
      const raf = requestAnimationFrame(() => {
        const node = nav.current?.querySelector('[aria-current=page]')
        node?.scrollIntoView({ block: 'nearest', behavior: 'instant' })
      })
      return () => cancelAnimationFrame(raf)
    }
  }, [id, hidden, term])
  function choose(key: LabId) {
    filter('')
    select(key)
  }
  function keys(e: KeyboardEvent) {
    if (e.key === 'Enter' && matching[0]) choose(matching[0])
    if (e.key === 'Escape') {
      filter('')
      input.current?.blur()
      e.stopPropagation()
    }
    if (e.key === 'ArrowDown') nav.current?.querySelector<HTMLButtonElement>('.lab-link')?.focus()
  }
  return (
    <aside className="sidebar" inert={hidden} aria-label="实验导航">
      <div className="brand">
        <img src={import.meta.env.BASE_URL + 'signal.svg'} alt="" width="41" height="41" />
        <span>SignalLab</span>
        <button type="button" className="icon" title="收起侧栏" aria-label="收起侧栏" onClick={collapse}>
          {dynamic ? <X size={20} /> : <PanelLeft size={18} />}
        </button>
      </div>
      <div className="search">
        <Search size={16} />
        <input
          type="search"
          ref={input}
          placeholder="搜索实验"
          aria-label="搜索实验"
          value={query}
          onChange={(e) => filter(e.target.value)}
          onKeyDown={keys}
        />
        {query ? (
          <button
            type="button"
            className="icon"
            aria-label="清空搜索"
            onClick={() => {
              filter('')
              input.current?.focus()
            }}
          >
            <X size={15} />
          </button>
        ) : (
          <kbd>{/Mac|iPhone|iPad/.test(navigator.platform) ? '⌘ K' : 'Ctrl K'}</kbd>
        )}
      </div>
      <nav ref={nav} className="nav">
        {groups.map((group, index) => {
          const items = group.labs.filter((lab) => matching.includes(lab))
          if (!items.length) return null
          const open = !!term || !closed.includes(index)
          return (
            <div key={group.name} className="lab-group">
              <button
                type="button"
                className="group-title"
                aria-expanded={open}
                disabled={!!term}
                onClick={() => setClosed(open ? [...closed, index] : closed.filter((v) => v !== index))}
              >
                {group.name}
                <ChevronDown size={14} />
              </button>
              {open &&
                items.map((key) => (
                  <button
                    key={key}
                    type="button"
                    className="lab-link"
                    aria-current={key === id ? 'page' : undefined}
                    onClick={() => choose(key)}
                  >
                    <LabIcon id={key} />
                    <span>{labs[key].short ?? labs[key].title}</span>
                    {key === 'fft' && <small>FFT</small>}
                  </button>
                ))}
            </div>
          )
        })}
        {!matching.length && (
          <div className="no-results">
            未找到相关实验
            <button type="button" onClick={() => filter('')}>
              清空搜索
            </button>
          </div>
        )}
      </nav>
      <div className="nav-bottom">
        <button type="button" onClick={openHelp}>
          <CircleHelp size={18} />
          使用帮助
        </button>
        <button
          type="button"
          className="appearance-toggle"
          aria-label="外观设置"
          title="外观设置"
          onClick={openSettings}
        >
          <i />
          外观
        </button>
      </div>
    </aside>
  )
}
