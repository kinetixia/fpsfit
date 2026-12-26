// Makes the sectors around the player solid in a kimpact world and takes them away again behind the player.
//   import { addCity } from './kimpact/map.js'
//   const ground = solidWorld(world, physics, { addCity, look, scene })
//   every frame after physics.advance(dt):     ground.update(camera)
// Without kimpact do the same by hand: make fixed boxes in world.on('data', ...) and remove them in world.on('gone', ...).
/**
 * @param {object} world
 * @param {object} physics
 * @param {{addCity?:Function,each?:number,[key:string]:unknown}} [options]
 */
export function solidWorld(world, physics, { addCity = null, each = 80, ...options } = {}) {
  const parts = new Map(),
    waits = new Map(),
    size = world.sectors.size
  const previousReach = physics.reach
  if (!(Number.isFinite(size) && size > 0 && Number.isFinite(Math.min(previousReach, world.reach.data)))) {
    throw new Error('Expected a positive sector size and a finite physics range')
  }
  const nearby = (t, focus) => {
    if (!focus) return false
    const radius = physics.reach * 1.08
    return (
      t.i * size <= focus.x + radius &&
      (t.i + 1) * size >= focus.x - radius &&
      t.j * size <= focus.z + radius &&
      (t.j + 1) * size >= focus.z - radius
    )
  }
  const wait = (t) => {
    if (waits.has(t.id)) return
    const box = { min: { x: t.i * size, z: t.j * size }, max: { x: (t.i + 1) * size, z: (t.j + 1) * size } }
    waits.set(t.id, { box, tile: t })
    physics.pause(box)
  }
  const go = (t) => {
    const box = waits.get(t.id)?.box
    if (box) {
      waits.delete(t.id)
      physics.resume(box)
    }
  }
  // Further away than the loaded ground everything has to rest.
  physics.reach = Math.min(physics.reach, Math.max(size, world.reach.data * 0.9))
  const data = (t, { solids, props }) => {
    if (nearby(t, physics.focus)) wait(t)
    const part = { ground: physics.addGround(solids, { each, done: () => go(t) }) }
    parts.set(t.id, part)
    if (addCity && props.some((p) => p.box))
      part.city = addCity(
        physics,
        {
          solids: [],
          props: props.filter((p) => p.box),
          sync: (...l) => world.sync(...(l.length ? l : props)),
          get weather() {
            return world.weather
          },
        },
        { ...options, solids: false }
      )
  }
  const gone = (t) => {
    const part = parts.get(t.id)
    if (!part) return
    if (nearby(t, physics.focus)) wait(t)
    else go(t)
    part.city?.remove()
    physics.removeGround(part.ground)
    parts.delete(t.id)
  }
  world.on('data', data)
  world.on('gone', gone)
  return {
    update(camera) {
      const f = physics.focus
      for (const { tile } of waits.values()) if (!nearby(tile, f)) go(tile)
      // Re-arm missing ground before it comes back into simulation range.
      if (f) {
        const radius = physics.reach * 1.08
        for (let i = Math.floor((f.x - radius) / size); i <= Math.floor((f.x + radius) / size); i++) {
          for (let j = Math.floor((f.z - radius) / size); j <= Math.floor((f.z + radius) / size); j++) {
            const t = world.sectors.tile(i, j, size)
            if (!t?.entry.data) continue
            if (parts.get(t.id)?.ground?.ready === false || !world.ready(i * size, j * size)) wait(t)
            else go(t)
          }
        }
      }
      for (const p of parts.values()) p.city?.update(camera)
    },
    get cars() {
      return new Map([...parts.values()].flatMap((p) => [...(p.city?.cars ?? [])]))
    },
    remove() {
      world.off('data', data)
      world.off('gone', gone)
      for (const p of parts.values()) {
        p.city?.remove()
        physics.removeGround(p.ground)
      }
      parts.clear()
      for (const { box } of waits.values()) physics.resume(box)
      waits.clear()
      physics.reach = previousReach
    },
  }
}
