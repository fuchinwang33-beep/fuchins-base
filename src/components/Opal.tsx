import { useLayoutEffect, useRef } from 'react'
import { finishes } from '../styles/palette'
import { clamp } from '../dsp/math'

const rgb = (hex: string) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16))
function mix(a: string, b: string, t: number) {
  const c = rgb(a),
    d = rgb(b)
  return 'rgb(' + c.map((channel, i) => Math.round(channel + (d[i] - channel) * t)).join(',') + ')'
}

// Rasterise the narrow spectral edges only on resize or a change of material.
// Moving the resulting texture avoids rebuilding thousands of gradient stops per frame.
function makeFront(w: number, h: number, colors: string[], preview: boolean) {
  const layer = document.createElement('canvas')
  const ctx = layer.getContext('2d')!
  layer.width = Math.ceil(w * 1.72)
  layer.height = h
  const [ivory, iris, ice, edge, violet, back, ink] = colors
  const light = '#ffffff'
  const paintStops: [number, string][] = [
    [0, ivory],
    [0.2, mix(ivory, iris, 0.19)],
    [0.34, mix(ivory, iris, 0.5)],
    [0.4, mix(iris, light, 0.19)],
    [0.403, mix(iris, light, 0.42)],
    [0.426, mix(iris, light, 0.245)],
    [0.49, mix(iris, ice, 0.17)],
    [0.493, mix(iris, light, 0.48)],
    [0.501, mix(iris, light, 0.27)],
    [0.57, mix(iris, ice, 0.35)],
    [0.573, mix(light, ice, 0.52)],
    [0.58, mix(ice, iris, 0.53)],
    [0.662, mix(ice, edge, 0.17)],
    [0.664, mix(ice, light, 0.35)],
    [0.672, mix(ice, light, 0.16)],
    [0.749, mix(ice, ivory, 0.34)],
    [0.751, mix(ice, ivory, 0.79)],
    [0.757, mix(ice, ivory, 0.55)],
    [0.808, mix(ice, edge, 0.22)],
    [0.814, mix(ice, edge, 0.16)],
    [0.816, mix(ice, light, 0.21)],
    [0.822, mix(ice, edge, 0.26)],
    [0.873, mix(ice, edge, 0.5)],
    [0.88, mix(light, ice, 0.79)],
    [0.884, mix(ice, edge, 0.49)],
    [0.923, mix(ice, edge, 0.6)],
    [0.926, mix(light, ice, 0.54)],
    [0.93, mix(ice, edge, 0.5)],
    [0.966, mix(ice, edge, 0.37)],
    [0.991, mix(ice, ivory, 0.45)],
    [1, '#fff4cb'],
    [1.003, ice],
    [1.017, mix(ice, edge, 0.4)],
    [1.035, mix(edge, iris, 0.35)],
    [1.077, mix(edge, violet, 0.42)],
    [1.118, mix(violet, back, 0.45)],
    [1.19, back],
    [1.31, mix(ink, back, 0.42)],
    [1.65, ink],
  ]
  const scale = Math.min(w * 0.575, h * 5.6)
  const center = w * (preview ? 0.82 : 0.722)
  const lean = Math.min(w * 0.158, h * 1.38)
  const pos = (u: number) =>
    center + lean * (0.22 - 0.46 * u + 0.058 * Math.cos((u + 0.32) * Math.PI * 1.54))
  for (let y = 0; y < h; y++) {
    const u = y / h
    const rim = pos(u)
    const band = scale * (1 + 0.07 * Math.sin(Math.PI * u + 1) + 0.06 * Math.cos(3.4 * u + 1.6))
    const g = ctx.createLinearGradient(rim - band, 0, rim + band * 0.65, 0)
    for (const [t, color] of paintStops) {
      const s = t < 1 ? t + Math.sin(t * 8 + u * 3 - 3) * t * (1 - t) * 0.039 : t
      g.addColorStop(s / 1.65, color)
    }
    ctx.fillStyle = g
    ctx.fillRect(0, y, layer.width, 1)
  }
  ctx.beginPath()
  for (let y = 0; y <= h; y++) ctx.lineTo(pos(y / h), y)
  ctx.strokeStyle = '#fffbd6ed'
  ctx.lineWidth = Math.max(1, h / 185)
  ctx.stroke()
  return layer
}

function painter(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  colors: string[],
  preview: boolean,
) {
  const layer = makeFront(w, h, colors, preview)
  const [ivory, , , , , , ink] = colors
  const wash = ctx.createLinearGradient(0, 0, w, 0)
  wash.addColorStop(0, ivory)
  wash.addColorStop(preview ? 0.1 : 0.28, ivory + 'a3')
  wash.addColorStop(preview ? 0.36 : 0.48, ivory + '00')
  wash.addColorStop(preview ? 0.86 : 0.7, ink + '00')
  wash.addColorStop(preview ? 0.995 : 0.83, ink + (preview ? '5a' : 'ce'))
  wash.addColorStop(1, ink + (preview ? '5a' : 'ff'))
  return (progress: number, offset: number) => {
    const amount = 1 - progress
    const shift = w * (offset - (preview ? 0.625 : 0.32) * amount - (preview ? 0 : 0.036))
    const lean = amount * (preview ? 0.21 : 0.47) + offset * 1.5
    const center = w * (preview ? 0.82 : 0.722) + shift
    ctx.save()
    ctx.setTransform(1, 0, lean, 1, shift - (lean * h) / 2, 0)
    ctx.drawImage(layer, 0, 0)
    ctx.restore()
    ctx.fillStyle = wash
    ctx.fillRect(0, 0, w, h)
    const beam = ctx.createLinearGradient(
      center - w * 0.17,
      0,
      center + w * 0.17,
      Math.min(w * 0.22, h * 1.23),
    )
    beam.addColorStop(0, '#ffffff00')
    beam.addColorStop(0.46, '#ffffff12')
    beam.addColorStop(0.68, '#ffffff2c')
    beam.addColorStop(0.715, '#f6ecff04')
    beam.addColorStop(0.98, '#cfdbff00')
    ctx.fillStyle = beam
    ctx.fillRect(0, 0, w, h)
  }
}

interface OpalProps {
  finish: number
  scene: string
  motion: boolean
  preview?: boolean
}
export function Opal({ finish, scene, motion, preview = false }: OpalProps) {
  const ref = useRef<HTMLCanvasElement>(null)
  const value = useRef<HTMLSpanElement>(null)
  useLayoutEffect(() => {
    const el = ref.current!,
      ctx = el.getContext('2d')
    const parent = el.parentElement!
    if (!ctx) return
    const old = document.createElement('canvas')
    old.width = el.width
    old.height = el.height
    if (old.width && old.height) old.getContext('2d')!.drawImage(el, 0, 0)
    let raf = 0,
      offset = 0,
      goal = 0,
      first = true
    const start = performance.now()
    let paint: (progress: number, offset: number) => void
    function draw(now: number) {
      raf = 0
      const elapsed = now - start
      const t = motion ? clamp(elapsed / (preview ? 2250 : 1850), 0, 1) : 1
      const p = t < 0.5 ? 2 * t * t : 1 - 2 * (1 - t) ** 2
      offset += (goal - offset) * 0.105
      paint(p, offset)
      if (elapsed < 360 && motion && old.width && old.height) {
        ctx!.globalAlpha = clamp(1 - elapsed / 360, 0, 1)
        ctx!.drawImage(old, 0, 0, el.width, el.height)
        ctx!.globalAlpha = 1
      }
      if (value.current) value.current.textContent = String(Math.round(p * 100))
      if (t < 1 || Math.abs(goal - offset) > 0.0002) raf = requestAnimationFrame(draw)
    }
    function schedule() {
      if (!raf) raf = requestAnimationFrame(draw)
    }
    function resize() {
      const dpr = Math.min(window.devicePixelRatio || 1, 2)
      const w = Math.max(Math.round(parent.clientWidth * dpr), 1)
      const h = Math.max(Math.round(parent.clientHeight * dpr), 1)
      if (!first && w === el.width && h === el.height) return
      first = false
      el.width = w
      el.height = h
      paint = painter(ctx!, w, h, finishes[finish].hex, preview)
      cancelAnimationFrame(raf)
      draw(performance.now())
    }
    function move(e: PointerEvent) {
      if (!motion || e.pointerType !== 'mouse') return
      const r = parent.getBoundingClientRect()
      goal = ((e.clientX - r.left) / r.width - 0.5) * 0.085
      schedule()
    }
    function reset() {
      goal = 0
      schedule()
    }
    const observer = new ResizeObserver(resize)
    observer.observe(parent)
    resize()
    parent.addEventListener('pointermove', move)
    parent.addEventListener('pointerleave', reset)
    return () => {
      observer.disconnect()
      cancelAnimationFrame(raf)
      parent.removeEventListener('pointermove', move)
      parent.removeEventListener('pointerleave', reset)
    }
  }, [finish, scene, motion, preview])
  return (
    <>
      <canvas className="opal" aria-hidden ref={ref} />
      {preview && (
        <div className="finish-copy" aria-hidden key={scene + '-' + finish}>
          <div>
            <small>{finishes[finish].name} · SIGNAL LAB</small>
            <span>{finishes[finish].en}</span>
          </div>
          <span>
            <span ref={value} />
            <sup>%</sup>
          </span>
        </div>
      )}
    </>
  )
}
