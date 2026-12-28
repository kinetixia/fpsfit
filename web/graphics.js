// Display choices belong to the player. Frame scheduling is independent.
export const graphicsDefaults = Object.freeze({ shadows: false, effects: false, grass: true, distance: 320 })
export function graphicsSettings(
  key = 'ferret.graphics',
  storage,
  { distances = [220, 320, 420], defaults = {} } = {}
) {
  const options = new Set(distances.filter((n) => Number.isFinite(n) && n > 0))
  if (!options.size) throw RangeError('Provide at least one positive draw distance')
  const base = Object.freeze(
    Object.fromEntries(
      Object.entries(graphicsDefaults).map(([k, v]) => {
        const d = defaults[k]
        if (k === 'distance') return [k, options.has(d) ? d : options.has(v) ? v : options.values().next().value]
        return [k, typeof d === 'boolean' ? d : v]
      })
    )
  )
  let state = base
  const normalize = (values) =>
    Object.freeze(
      Object.fromEntries(
        Object.entries(base).map(([name, fallback]) => {
          const v = values?.[name]
          return [name, (name === 'distance' ? options.has(v) : typeof v === 'boolean') ? v : fallback]
        })
      )
    )
  try {
    storage ??= globalThis.localStorage
    state = normalize(JSON.parse(storage?.getItem(key) ?? 'null'))
  } catch {}
  const listeners = new Set()
  return {
    get value() {
      return state
    },
    subscribe(fn) {
      listeners.add(fn)
      fn(state)
      return () => listeners.delete(fn)
    },
    change(values) {
      const next = normalize({ ...state, ...values })
      if (Object.keys(base).every((k) => state[k] === next[k])) return
      state = next
      try {
        storage?.setItem(key, JSON.stringify(state))
      } catch {}
      for (const fn of listeners) fn(state)
    },
    reset() {
      this.change(base)
    },
  }
}
