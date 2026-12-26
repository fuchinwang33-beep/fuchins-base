import { expect, it, describe } from 'vitest'
import { defaults, labIds, labs, validated } from '../src/lab/catalog'
import { simulate } from '../src/lab/simulate'

describe('交互实验的参数边界', () => {
  it.each(labIds)('%s · 默认值与所有控件极值均产生有效实验', (id) => {
    const defaultsForLab = defaults(id)
    const spec = labs[id]
    const bounds = [false, true].map((high) => {
      const values = defaults(id)
      spec.controls.forEach((c) => {
        if (c.type === 'choice') values[c.key] = high ? c.options.length - 1 : 0
        if (c.type === 'slider') values[c.key] = high ? c.max : c.min
      })
      return values
    })
    for (const p of [defaultsForLab, ...bounds]) {
      expect(validated(id, p)).toEqual(p)
      const { sim } = simulate(id, p)
      expect(sim.clock.max).toBeGreaterThan(sim.clock.min)
      expect(sim.clock.step).toBeGreaterThan(0)
      for (const fig of [sim.main, sim.secondary, sim.detail]) {
        for (const axis of [fig.x, fig.y]) {
          expect(Number.isFinite(axis.min + axis.max)).toBe(true)
          expect(axis.max).toBeGreaterThan(axis.min)
        }
        expect(fig.curves.length).toBeGreaterThan(0)
        for (const c of fig.curves) {
          expect(c.x.length).toBe(c.y.length)
          expect(c.x.length).toBeGreaterThan(0)
          expect(c.x.every(Number.isFinite)).toBe(true)
          expect(c.y.every((v) => Number.isFinite(v) || c.name === '相位')).toBe(true)
        }
      }
      expect(JSON.stringify(sim.readings)).not.toMatch(/NaN|undefined|Infinity/)
    }
  })
  it('共享链接参数经过限幅和量化', () => {
    const p = validated('series', { amp: 500, terms: Infinity, phase: 14.9, shape: -1, seed: -9 })
    expect(p.amp).toBe(2)
    expect(p.terms).toBe(5)
    expect(p.phase).toBe(15)
    expect(p.seed).toBe(1)
    expect(p.shape).toBe(0)
  })
})
