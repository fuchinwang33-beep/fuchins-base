import { ChevronDown, Pause, Play, Repeat, RotateCcw, StepForward } from 'lucide-react'
import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react'
import { clamp } from '../dsp/math'
import { labs, type LabId } from '../lab/catalog'
import type { Simulation } from '../lab/plots'

export function usePlayback(id: LabId, active: boolean, autoplay: boolean, initial = 0.16) {
  const [playing, setPlaying] = useState(autoplay)
  const [loop, setLoop] = useState(true)
  const [speed, setSpeed] = useState(1)
  const progress = useRef(initial)
  const listeners = useRef(new Set<(p: number) => void>())
  const subscribe = useCallback((fn: (p: number) => void) => {
    listeners.current.add(fn)
    fn(progress.current)
    return () => {
      listeners.current.delete(fn)
    }
  }, [])
  const setPosition = useCallback((v: number) => {
    progress.current = clamp(v, 0, 1)
    listeners.current.forEach((fn) => fn(progress.current))
  }, [])
  const seek = useCallback(
    (v: number) => {
      setPlaying(false)
      setPosition(v)
    },
    [setPosition],
  )
  const toggle = useCallback(() => {
    if (!playing && progress.current >= 1) setPosition(0)
    setPlaying(!playing)
  }, [playing, setPosition])
  useEffect(() => {
    if (!playing || !active) return
    let last = 0,
      raf = 0
    function frame(now: number) {
      const dt = last ? Math.min(80, now - last) : 0
      last = now
      const value = progress.current + (speed * dt) / (1000 * (labs[id].seconds ?? 10))
      if (value >= 1 && !loop) {
        setPosition(1)
        setPlaying(false)
        return
      }
      setPosition(value % 1)
      raf = requestAnimationFrame(frame)
    }
    raf = requestAnimationFrame(frame)
    return () => cancelAnimationFrame(raf)
  }, [playing, loop, speed, setPosition, id, active])
  return useMemo(
    () => ({
      playing,
      setPlaying,
      toggle,
      seek,
      setPosition,
      subscribe,
      progress,
      speed,
      setSpeed,
      loop,
      setLoop,
    }),
    [playing, toggle, seek, setPosition, subscribe, speed, loop],
  )
}
export type Player = ReturnType<typeof usePlayback>

function readout(t: number, unit: string, precise = false) {
  const value =
    unit === 'n' || unit === 'dB'
      ? Math.round(t)
      : precise
        ? t.toFixed(4).replace(/(\.\d{2}\d*?)0+$/, '$1')
        : t.toFixed(2)
  return unit === 'n' ? 'n = ' + value : value + ' ' + unit
}

export function Transport({ player, clock }: { player: Player; clock: Simulation['clock'] }) {
  const track = useRef<HTMLInputElement>(null),
    time = useRef<HTMLOutputElement>(null)
  const { min, max, unit, step } = clock
  useLayoutEffect(
    () =>
      player.subscribe((p) => {
        const el = track.current!
        const v = readout(min + (max - min) * p, unit, !player.playing)
        time.current!.textContent = v
        el.value = String(10000 * p)
        el.style.setProperty('--pct', p * 100 + '%')
        el.setAttribute('aria-valuetext', v)
      }),
    [max, min, unit, player],
  )
  const label = player.playing ? '暂停' : '播放'
  return (
    <div className="transport">
      <button
        type="button"
        className="play circle"
        aria-label={label}
        title={label + ' (空格)'}
        onClick={player.toggle}
      >
        {player.playing ? (
          <Pause size={17} fill="currentColor" strokeWidth={2.7} />
        ) : (
          <Play size={18} fill="currentColor" />
        )}
      </button>
      <button
        type="button"
        className="icon back-start"
        aria-label="回到起点"
        title="回到起点"
        onClick={() => player.setPosition(0)}
      >
        <RotateCcw size={17} />
      </button>
      <button
        type="button"
        className="icon next-step"
        aria-label="前进一步"
        title="前进一步"
        onClick={() => player.seek(player.progress.current + step / (max - min))}
      >
        <StepForward size={19} />
      </button>
      <output aria-live="off" ref={time} className="time" />
      <input
        ref={track}
        type="range"
        className="range timeline"
        aria-label="仿真进度"
        min={0}
        max={10000}
        step={1}
        defaultValue={0}
        onChange={(e) => player.seek(+e.currentTarget.value / 10000)}
        onKeyDown={(e) => {
          if (['ArrowRight', 'ArrowLeft', 'ArrowUp', 'ArrowDown'].includes(e.key)) {
            e.preventDefault()
            const sign = e.key === 'ArrowRight' || e.key === 'ArrowUp' ? 1 : -1
            player.seek(player.progress.current + (sign * step) / (max - min))
          }
        }}
        onPointerDown={() => player.setPlaying(false)}
      />
      <span className="time end-time">{readout(max, unit, step === 1 / 1024)}</span>
      <label className="speed">
        <span>{player.speed}×</span>
        <ChevronDown size={14} />
        <select
          value={player.speed}
          aria-label="播放速度"
          onChange={(e) => player.setSpeed(+e.currentTarget.value)}
        >
          {[0.25, 0.5, 1, 1.5, 2].map((v) => (
            <option key={v} value={v}>
              {v}×
            </option>
          ))}
        </select>
      </label>
      <button
        type="button"
        className="icon loop"
        title="循环播放"
        aria-label="循环播放"
        aria-pressed={player.loop}
        onClick={() => player.setLoop(!player.loop)}
      >
        <Repeat size={18} />
      </button>
    </div>
  )
}
