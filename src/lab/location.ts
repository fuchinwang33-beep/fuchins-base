import { defaults, isLab, labs, validated, type LabId, type Params } from './catalog'
export const tabs = ['lab', 'theory', 'example', 'quiz'] as const
export type Tab = (typeof tabs)[number]
export interface Route {
  id: LabId
  params: Params
  tab: Tab
  progress?: number
}
export function parseHash(hash: string): Route {
  const [key, query] = hash.replace(/^#\/?/, '').split('?')
  const id = isLab(key) ? key : 'series'
  const search = new URLSearchParams(query)
  const tab = tabs.find((t) => t === search.get('view')) ?? 'lab'
  const params = defaults(id)
  for (const name of Object.keys(params)) {
    const value = search.get(name)
    if (value !== null && value.trim() !== '') params[name] = Number(value)
  }
  const t = Number(search.get('t'))
  const progress = search.has('t') && search.get('t')?.trim() && t >= 0 && t <= 1 ? t : undefined
  return { id, tab, params: validated(id, params), progress }
}
export function hashFor({ id, params, tab, progress }: Route) {
  const query = new URLSearchParams()
  const base = defaults(id)
  if (tab !== 'lab') query.set('view', tab)
  Object.keys(base).forEach((k) => {
    if (base[k] !== params[k]) query.set(k, String(params[k]))
  })
  if (progress !== undefined) query.set('t', String(+progress.toFixed(9)))
  return '#/' + id + (query.toString() ? '?' + query.toString() : '')
}
export function paramSummary(id: LabId, params: Params) {
  return labs[id].controls.map(
    (c) =>
      c.title +
      ' ' +
      (c.type === 'choice'
        ? c.options[params[c.key]]
        : String(params[c.key]) + (c.type === 'slider' ? c.unit : '')),
  )
}
