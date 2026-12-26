import { useEffect, useRef, useState } from 'react'
import {
  Activity,
  BookOpen,
  Check,
  ChevronDown,
  ChevronRight,
  CircleCheckBig,
  Download,
  FileSpreadsheet,
  ImageDown,
  Link2,
  Moon,
  PanelLeft,
  Sigma,
  Sun,
} from 'lucide-react'
import { groups, labIds, labs, type LabId } from '../lab/catalog'
import { hashFor, tabs, type Tab } from '../lab/location'
import type { Experiment } from '../lab/plots'
import type { Theme } from '../styles/palette'
import { Opal } from './Opal'
import { Dialog } from './Dialog'
import type { Player } from './Transport'

interface Props {
  id: LabId
  exp?: Experiment
  player: Player
  tab: Tab
  switchTab: (tab: Tab) => void
  finish: number
  theme: Theme
  motion: boolean
  toggleTheme: () => void
  hidden: boolean
  showNav: () => void
  pending: boolean
}
const tabLabels = ['交互实验', '原理与推导', '典型例题', '自测练习']
const tabIcons = [Activity, Sigma, BookOpen, CircleCheckBig]
function ExportMenu({ exp, tab, player, theme, pending }: Props) {
  const [open, show] = useState(false)
  const [copy, fallback] = useState('')
  const [feedback, setFeedback] = useState('')
  const area = useRef<HTMLDivElement>(null)
  useEffect(() => {
    if (!open) return
    function dismiss(e: PointerEvent) {
      if (!area.current?.contains(e.target as Node)) show(false)
    }
    function key(e: KeyboardEvent) {
      if (e.key === 'Escape') show(false)
    }
    document.addEventListener('pointerdown', dismiss)
    document.addEventListener('keydown', key)
    return () => {
      document.removeEventListener('pointerdown', dismiss)
      document.removeEventListener('keydown', key)
    }
  }, [open])
  useEffect(() => {
    if (!feedback) return
    const timer = setTimeout(() => setFeedback(''), 2400)
    return () => clearTimeout(timer)
  }, [feedback])
  async function exportData(action: string) {
    if (!exp) return
    show(false)
    const progress = player.progress.current
    if (action === 'share') {
      const url = new URL(location.href)
      url.hash = hashFor({ id: exp.id, params: exp.params, progress, tab })
      try {
        await navigator.clipboard.writeText(url.toString())
        setFeedback('实验链接已复制')
      } catch {
        fallback(url.toString())
      }
      return
    }
    try {
      const { chartImage, csv, saveBlob } = await import('../lab/export')
      const blob =
        action === 'png'
          ? await chartImage(exp, progress, theme)
          : new Blob([csv(exp, progress)], { type: 'text/csv;charset=utf-8' })
      saveBlob(blob, 'SignalLab-' + labs[exp.id].title + '.' + action)
      setFeedback(action === 'png' ? '实验图已生成' : '数据文件已生成')
    } catch {
      setFeedback('导出失败，请重试')
    }
  }
  return (
    <div ref={area} className="exports">
      <button
        type="button"
        className="export-button"
        aria-expanded={open}
        onClick={() => show(!open)}
        aria-label="导出"
      >
        <Download size={17} />
        <span>导出</span>
        <ChevronDown size={14} />
      </button>
      {open && (
        <div className="glass export-list">
          <button type="button" disabled={!exp || pending} onClick={() => exportData('png')}>
            <ImageDown size={17} />
            实验图像 <small>PNG</small>
          </button>
          <button type="button" disabled={!exp || pending} onClick={() => exportData('csv')}>
            <FileSpreadsheet size={17} />
            仿真数据 <small>CSV</small>
          </button>
          <button type="button" disabled={!exp || pending} onClick={() => exportData('share')}>
            <Link2 size={17} />
            复制实验链接
          </button>
        </div>
      )}
      {feedback && (
        <div className="glass feedback" role="status">
          <Check size={16} />
          {feedback}
        </div>
      )}
      {copy && (
        <Dialog title="复制实验链接" onClose={() => fallback('')}>
          <input
            className="copy-url"
            value={copy}
            aria-label="实验链接"
            readOnly
            autoFocus
            onFocus={(e) => e.target.select()}
          />
        </Dialog>
      )}
    </div>
  )
}

export function Header(props: Props) {
  const { id, player, tab, switchTab, finish, theme, motion, toggleTheme, hidden, showNav } = props
  const spec = labs[id]
  const group = groups.find((g) => g.labs.some((key) => key === id))!.name
  const index = String(labIds.indexOf(id) + 1).padStart(2, '0')
  return (
    <header className="workspace-head">
      <div className="banner">
        <Opal finish={finish} scene={id} motion={motion} />
        {hidden && (
          <button
            className="icon nav-open"
            type="button"
            onClick={showNav}
            aria-label="打开实验导航"
            title="打开实验导航"
          >
            <PanelLeft size={21} />
          </button>
        )}
        <div className="banner-title" key={id + '-' + finish}>
          <div className="eyebrow">
            {group}
            <ChevronRight size={12} strokeWidth={2.5} />
            <span>LAB {index}</span>
          </div>
          <h1 className={spec.title.length > 8 ? 'long-title' : ''}>
            {spec.title}
            <em lang="en" className={spec.english.length > 23 ? 'extended' : ''}>
              {spec.english}
            </em>
          </h1>
        </div>
        <div className="banner-actions">
          <button
            type="button"
            aria-label={theme === 'dark' ? '切换至浅色' : '切换至深色'}
            title={theme === 'dark' ? '切换至浅色' : '切换至深色'}
            className="theme-button circle"
            onClick={toggleTheme}
          >
            {theme === 'dark' ? <Sun size={19} /> : <Moon size={19} />}
          </button>
          <ExportMenu {...props} />
        </div>
      </div>
      <div className="subhead">
        <div className="tabs" aria-label="学习内容">
          {tabs.map((key, i) => {
            const Icon = tabIcons[i]
            return (
              <button key={key} type="button" aria-pressed={tab === key} onClick={() => switchTab(key)}>
                <Icon size={17} />
                {tabLabels[i]}
              </button>
            )
          })}
        </div>
        {tab === 'lab' && (
          <span className={'running' + (player.playing ? '' : ' idle')}>
            <span />
            {player.playing ? '仿真运行中' : '仿真已暂停'}
          </span>
        )}
      </div>
    </header>
  )
}
