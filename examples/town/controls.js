export function controls(action) {
  const keys = new Set(),
    downs = new Map()
  const down = (code) => {
    if (!keys.has(code)) action(code)
    keys.add(code)
  }
  addEventListener('keydown', (e) => {
    if (!e.repeat && !e.metaKey && !e.ctrlKey) down(e.code)
  })
  addEventListener('keyup', (e) => keys.delete(e.code))
  addEventListener('blur', () => {
    keys.clear()
    downs.clear()
  })
  for (const b of document.querySelectorAll('button[data-key]')) {
    b.onpointerdown = (e) => {
      b.setPointerCapture(e.pointerId)
      downs.set(e.pointerId, b.dataset.key)
      down(b.dataset.key)
    }
    b.onlostpointercapture = (e) => {
      keys.delete(downs.get(e.pointerId))
      downs.delete(e.pointerId)
    }
    b.onclick = (e) => {
      if (!e.detail) action(b.dataset.key)
    }
  }
  let held = false
  const has = (a, b) => Number(keys.has(a) || keys.has(b))
  return {
    keys,
    read() {
      const pad = navigator.getGamepads?.()[0]
      const press = !!pad?.buttons[0]?.pressed
      if (press && !held) action('KeyE')
      held = press
      const axis = pad?.axes[0] ?? 0
      return {
        steer: Math.abs(axis) > 0.14 ? axis : has('KeyD', 'ArrowRight') - has('KeyA', 'ArrowLeft'),
        throttle: Math.max(pad?.buttons[7]?.value ?? 0, has('KeyW', 'ArrowUp')),
        brake: Math.max(pad?.buttons[6]?.value ?? 0, has('KeyS', 'ArrowDown')),
        handbrake: has('Space'),
      }
    },
  }
}
