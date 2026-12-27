// Display choices belong to the player. Frame scheduling is independent.
export const graphicsDefaults = Object.freeze({ shadows: false, effects: false, grass: true, distance: 320 })
export function graphicsSettings(key = 'ferret.graphics', storage) {
  let state = graphicsDefaults
  const normalize = (values) =>
    Object.freeze(
      Object.fromEntries(
        Object.entries(graphicsDefaults).map(([name, fallback]) => {
          const v = values?.[name]
          return [name, (name === 'distance' ? [220, 320, 420].includes(v) : typeof v === 'boolean') ? v : fallback]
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
      state = normalize({ ...state, ...values })
      try {
        storage?.setItem(key, JSON.stringify(state))
      } catch {}
      for (const fn of listeners) fn(state)
    },
    reset() {
      this.change(graphicsDefaults)
    },
  }
}
