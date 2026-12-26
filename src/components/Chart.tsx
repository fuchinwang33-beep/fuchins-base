import { useLayoutEffect, useRef, useState, type PointerEvent } from 'react'
import {
  Activity,
  ChartNoAxesColumn,
  ChartScatter,
  Crosshair,
  Orbit,
  ChartSpline,
  Maximize2,
  Minimize2,
  ZoomIn,
  ZoomOut,
  type LucideIcon,
} from 'lucide-react'
import { type Experiment, type PlotKind } from '../lab/plots'
import type { Params } from '../lab/catalog'
import { clamp } from '../dsp/math'
import { paintBase } from '../charts/draw'
import { closest, frameFor, type Frame, type Slot } from '../charts/geometry'
import { paintOverlay, type Point } from '../charts/overlay'
import { colorSets, type Theme } from '../styles/palette'
import { Dialog } from './Dialog'
import { Transport, type Player } from './Transport'

interface ChartProps {
  slot: Slot
  exp: Experiment
  player: Player
  theme: Theme
  change: (values: Params) => void
  close?: () => void
}
const icons: Record<PlotKind, LucideIcon> = {
  signal: Activity,
  frequency: ChartNoAxesColumn,
  complex: Orbit,
  phasor: Orbit,
  constellation: ChartScatter,
  histogram: ChartNoAxesColumn,
  eye: Activity,
  ber: ChartSpline,
  samples: ChartNoAxesColumn,
  convolution: ChartSpline,
  response: ChartSpline,
}

function PlotCanvas({
  slot,
  exp,
  theme,
  player,
  change,
  measure,
  zoom,
}: ChartProps & { measure: boolean; zoom: number }) {
  const plot = exp.sim[slot]
  const base = useRef<HTMLCanvasElement>(null),
    overlay = useRef<HTMLCanvasElement>(null)
  const frame = useRef<Frame | undefined>(undefined),
    mouse = useRef<Point | undefined>(undefined)
  const drag = useRef('')
  const panStart = useRef({ x: 0, center: 0.5 })
  const center = useRef<number | undefined>(undefined)
  const reframe = useRef(() => {})
  const repaint = useRef(() => {})
  const dynamic = plot.probe || ['phasor', 'convolution', 'constellation'].includes(plot.kind)
  const { subscribe, progress, playing } = player
  useLayoutEffect(() => {
    const el = base.current!,
      front = overlay.current!
    const ctx = el.getContext('2d')!,
      fg = front.getContext('2d')!
    let alive = true
    function draw() {
      if (frame.current && alive)
        paintOverlay(
          fg,
          exp,
          slot,
          frame.current,
          theme,
          progress.current,
          measure ? mouse.current : undefined,
          !playing && !measure,
        )
    }
    repaint.current = draw
    function resize() {
      if (!alive) return
      const { clientWidth: w, clientHeight: h } = el
      if (w < 60 || h < 55) return
      const dpr = Math.min(3, Math.max(2, window.devicePixelRatio))
      const wh = Math.round(w * dpr),
        hh = Math.round(h * dpr)
      if (el.width !== wh || el.height !== hh) {
        el.width = front.width = wh
        el.height = front.height = hh
      }
      ctx.setTransform(wh / w, 0, 0, hh / h, 0, 0)
      fg.setTransform(wh / w, 0, 0, hh / h, 0, 0)
      const anchor = plot.probe ? progress.current : 0.5
      center.current =
        zoom === 1 ? undefined : clamp(center.current ?? anchor, 0.5 / zoom, 1 - 0.5 / zoom)
      frame.current = frameFor(plot, w, h, zoom, center.current)
      front.setAttribute(
        'aria-description',
        '横轴视窗 ' +
          Number(frame.current.min.toFixed(5)) +
          ' 至 ' +
          Number(frame.current.max.toFixed(5)),
      )
      paintBase(ctx, exp, slot, frame.current, theme)
      draw()
    }
    reframe.current = resize
    const observer = new ResizeObserver(resize)
    observer.observe(el)
    resize()
    const remove = dynamic ? subscribe(draw) : undefined
    if (document.fonts.status !== 'loaded') document.fonts.ready.then(resize)
    return () => {
      alive = false
      observer.disconnect()
      remove?.()
    }
  }, [exp, plot, slot, theme, dynamic, subscribe, progress, measure, zoom, playing])
  const isPlane = plot.kind === 'complex'
  const tunesSpectrum = slot === 'secondary' && (exp.id === 'filter' || exp.id === 'fft')
  const canPan = zoom > 1 && !measure
  function panTo(v: number) {
    center.current = clamp(v, 0.5 / zoom, 1 - 0.5 / zoom)
    reframe.current()
  }
  function pointer(e: PointerEvent<HTMLCanvasElement>, start = false) {
    const f = frame.current
    if (!f) return
    const rect = e.currentTarget.getBoundingClientRect()
    const x = ((e.clientX - rect.left) * f.width) / rect.width,
      y = ((e.clientY - rect.top) * f.height) / rect.height
    const vx = f.ux(x),
      vy = f.uy(y)
    if (start) {
      e.currentTarget.setPointerCapture(e.pointerId)
      if (canPan) {
        panStart.current = { x, center: center.current ?? 0.5 }
        drag.current = 'pan'
      } else if (!measure && tunesSpectrum) {
        drag.current =
          exp.id === 'filter'
            ? 'cutoff'
            : Math.abs(exp.params.f1 - vx) <= Math.abs(exp.params.f2 - vx)
              ? 'f1'
              : 'f2'
      } else if (!measure && plot.opening && Math.abs(f.px(plot.opening.x) - x) < 20) {
        drag.current = 'timing'
      } else if (
        !measure &&
        plot.hLine !== undefined &&
        exp.id === 'rayleigh' &&
        Math.abs(f.py(plot.hLine) - y) < 16
      ) {
        drag.current = 'threshold'
      } else if (isPlane && !measure) {
        const [p, z] = plot.curves.map((c) => closest(c, f, x, y))
        if (p.d < 22 && p.d < z.d) drag.current = 'pole'
        else if (z.d < 22 && z.i === 0) drag.current = 'zero'
      } else if (!measure && (plot.probe || plot.kind === 'convolution' || plot.kind === 'phasor')) {
        drag.current = 'cursor'
      }
    }
    if (drag.current === 'pan') {
      const start = panStart.current
      panTo(start.center + (start.x - x) / ((f.right - f.left) * zoom))
    } else if (['cutoff', 'f1', 'f2', 'timing', 'threshold'].includes(drag.current)) {
      change({ [drag.current]: drag.current === 'threshold' ? vy : vx })
    } else if (drag.current === 'pole') {
      change(
        exp.id === 'z'
          ? { radius: Math.hypot(vx, vy), angle: (Math.abs(Math.atan2(vy, vx)) * 180) / Math.PI }
          : { sigma: vx, omega: Math.abs(vy) },
      )
    } else if (drag.current === 'zero') change({ zero: vx })
    else if (drag.current === 'cursor') {
      const clock = exp.sim.clock
      const relative = (vx - clock.min) / (clock.max - clock.min)
      if (plot.kind === 'samples') player.seek(Math.round(vx) / plot.x.max)
      else if (plot.kind === 'phasor') player.seek(x / f.width)
      else if (plot.kind === 'convolution') player.seek((x - f.left) / (f.right - f.left))
      else player.seek(relative)
    } else if (measure) {
      mouse.current = { x, y }
      repaint.current()
    }
  }
  function end() {
    drag.current = ''
  }
  return (
    <div
      className={
        'plot-wrap' +
        (canPan ? ' pan' : '') +
        (tunesSpectrum ||
        isPlane ||
        measure ||
        plot.probe ||
        ['convolution', 'phasor'].includes(plot.kind)
          ? ' interactive'
          : '')
      }
    >
      <canvas ref={base} aria-hidden />
      <canvas
        ref={overlay}
        className={'drawing' + (measure ? ' measure' : '')}
        role="img"
        tabIndex={canPan ? 0 : undefined}
        onKeyDown={(e) => {
          if (canPan && (e.key === 'ArrowRight' || e.key === 'ArrowLeft')) {
            e.preventDefault()
            panTo((center.current ?? 0.5) + (e.key === 'ArrowRight' ? 0.15 : -0.15) / zoom)
          }
        }}
        aria-label={
          plot.title +
          '，横轴 ' +
          plot.x.label +
          '，纵轴 ' +
          plot.y.label +
          '。' +
          plot.curves
            .filter((c) => !c.hideLabel)
            .map((c) => c.name)
            .join('、')
        }
        onPointerDown={(e) => pointer(e, true)}
        onPointerMove={(e) => pointer(e)}
        onPointerUp={end}
        onPointerCancel={end}
        onLostPointerCapture={end}
        onPointerLeave={(e) => {
          if (e.pointerType === 'mouse') {
            mouse.current = undefined
            repaint.current()
          }
        }}
      />
    </div>
  )
}

export function Chart(props: ChartProps) {
  const { slot, exp, close, player, theme } = props
  const plot = exp.sim[slot]
  const [expanded, setExpanded] = useState(false)
  const [measure, setMeasure] = useState(false)
  const [zoom, setZoom] = useState(1)
  const big = !!close,
    isMain = slot === 'main'
  const Icon = icons[plot.kind],
    title = plot.title
  const showLegend = (big || isMain) && plot.kind !== 'phasor'
  const legend = plot.curves.filter((c) => !c.hideLabel)
  return (
    <>
      <section
        className={'chart glass ' + slot + ' ' + plot.kind + (big ? ' enlarged' : '')}
        data-chart={slot}
      >
        <div className="card-heading">
          <h2>
            <Icon className="heading-icon" size={20} />
            {title}
          </h2>
          {showLegend && legend.length > 0 && (
            <div className="legend">
              {legend.map((c) => (
                <span key={c.name}>
                  <i className={'key ' + c.mark} style={{ color: colorSets[theme][c.color] }} />
                  {c.name}
                </span>
              ))}
            </div>
          )}
          <div className="plot-actions">
            {big && !plot.fixedAspect && !['phasor', 'convolution', 'complex'].includes(plot.kind) && (
              <>
                <button
                  type="button"
                  className="icon"
                  title="缩小"
                  aria-label="缩小"
                  disabled={zoom === 1}
                  onClick={() => setZoom(zoom / 2)}
                >
                  <ZoomOut size={17} />
                </button>
                <span className="zoom">{zoom}×</span>
                <button
                  type="button"
                  className="icon"
                  title="放大"
                  aria-label="放大"
                  disabled={zoom === 8}
                  onClick={() => {
                    player.setPlaying(false)
                    setZoom(zoom * 2)
                  }}
                >
                  <ZoomIn size={17} />
                </button>
              </>
            )}
            {(isMain || big) && plot.kind !== 'phasor' && (
              <button
                type="button"
                className="icon"
                aria-pressed={measure}
                title="十字光标测量"
                aria-label="十字光标测量"
                onClick={() => {
                  setMeasure(!measure)
                  if (!measure) player.setPlaying(false)
                }}
              >
                <Crosshair size={18} />
              </button>
            )}
            <button
              type="button"
              className="icon"
              title={big ? '退出大图' : '放大查看'}
              aria-label={(big ? '退出大图' : '放大查看') + title}
              onClick={() => (big ? close() : setExpanded(true))}
            >
              {big ? <Minimize2 size={20} /> : <Maximize2 size={17} />}
            </button>
          </div>
        </div>
        <PlotCanvas {...props} measure={measure} zoom={zoom} />
        {plot.caption && <span className="plot-caption">{plot.caption}</span>}
        {zoom > 1 && !measure && (
          <span className="plot-caption">左右拖动平移视窗，开启十字光标读数</span>
        )}
        {(isMain || (big && (plot.probe || plot.symbols || plot.kind === 'phasor'))) && (
          <Transport player={player} clock={exp.sim.clock} />
        )}
      </section>
      {expanded && (
        <Dialog title={title} large onClose={() => setExpanded(false)}>
          <Chart {...props} close={() => setExpanded(false)} />
        </Dialog>
      )}
    </>
  )
}
