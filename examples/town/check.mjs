import { openTown } from '../../../ruckus/src/town.mjs'
import { fileURLToPath } from 'node:url'
import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import { createRequire } from 'node:module'
import { Scene, PerspectiveCamera } from 'three'
import { Kimpact } from '../../../kimpact/web/rapier.js'
import { Traffic, Shift, solidTraffic } from '../../../ruckus/web/index.js'
import { Neighbours } from '../../../betternpc/web/index.js'
import { patrol } from '../../../sentinel/web/patrol.js'
import { actors } from './actors.js'
import { Hatchback } from '../../../kimpact/web/cars.js'
import { Host } from '../../../ruckus/web/host.js'
import { openWorld } from '../../web/three.js'
import { solidWorld } from '../../web/kimpact.js'

const R = createRequire(new URL('../../../kimpact/package.json', import.meta.url))('@dimforge/rapier3d-compat')
await R.init()
const load = (path) => readFile(new URL('../../.ferret/town/' + path, import.meta.url), 'utf8')
const root = fileURLToPath(new URL('../../.ferret/town/', import.meta.url))
const packed = await openTown({ root, dir: root, places: 'packed/world.json' })
const raw = await openTown({ root, dir: root, places: 'world/places.json' })
assert.deepEqual(packed.grid.kind, raw.grid.kind)
assert.deepEqual(packed.places, raw.places)
const world = JSON.parse(await load('world/world.json'))
// Load real exported collision data without a browser or a graphics context.
for (const tile of world.sectors) {
  delete tile.near
  delete tile.far
  const body = await load('world/' + tile.data.file)
  tile.data.file = 'data:application/json;base64,' + Buffer.from(body).toString('base64')
}
delete world.kit
const camera = new PerspectiveCamera()
const map = await openWorld(world, { scene: new Scene(), camera })
camera.position.copy(map.start)
const rapier = new R.World({ x: 0, y: -9.81, z: 0 })
const physics = new Kimpact(R, rapier)
physics.focus = camera.position
const ground = solidWorld(map, physics, { each: Infinity })
try {
  assert.ok(await map.settle({ timeout: 5 }))
  ground.update(camera)
  assert.ok(rapier.colliders.len() > 0)
  assert.equal(physics.holes.size, 0)
  const { x, z } = map.start
  const y = map.groundAt(x, z).y
  const box = physics.addThing({ material: 'Wood', size: 0.4, position: { x, y: y + 3, z }, breaks: false })
  const host = new Host(await load('town.json'))
  const id = host.addPlayer(x, z)
  const player = host.town.who(id)
  const traffic = new Traffic(JSON.parse(await load('town.json')).roads, { spacing: 85 })
  assert.ok(traffic.cars.length >= 2)
  const lanes = solidTraffic(traffic, physics)
  const residents = new Neighbours(host.town, { count: 12, traffic: () => traffic.cars })
  const car = physics.addCar(Hatchback, { position: { x: -30, y: 0, z: 1.5 }, angle: -Math.PI / 2 })
  const draw = actors(new Scene(), car, traffic, residents, true)
  const shift = new Shift(host.town)
  const stops = host.town.places.filter((p) => !p.squares && Math.abs(p.z) < 12).sort((a, b) => a.x - b.x)
  assert.ok(shift.begin('courier', player, [stops[0].id, stops.at(-1).id]))
  const coverage = patrol(host.town, player, (p) => (map.groundAt(p.x, p.z) ? null : 'missing ground'))
  console.log(
    'Walk',
    coverage.visited.length,
    'entrances,',
    coverage.samples,
    'samples,',
    coverage.unreachable.length,
    'unreachable,',
    coverage.issues.length,
    'warnings'
  )
  assert.ok(coverage.visited.length)
  car.input.throttle = 0.6
  for (let i = 0; i < 180; i++) {
    lanes.step(player)
    physics.step(1 / 60)
    rapier.step()
    host.step(1 / 60)
    residents.update(1 / 60, player)
    traffic.step(1 / 60, residents.people)
  }
  draw(1 / 60, camera, false, 3, [])
  assert.ok(car.body.translation().x > -29)
  assert.ok(residents.people.every((p) => Number.isFinite(p.x + p.z)))
  residents.dispose()
  const count = rapier.colliders.len()
  lanes.dispose()
  assert.ok(rapier.colliders.len() < count)
  assert.ok(Math.abs(box.body.translation().y - y - 0.2) < 0.15)
  assert.ok(host.town.places.length > 0)
  assert.ok(Number.isFinite(host.status(id).health))
  console.log(
    'Verified',
    world.sectors.length,
    'sectors,',
    rapier.colliders.len(),
    'colliders and',
    host.town.places.length,
    'places'
  )
} finally {
  ground.remove()
  map.dispose()
  rapier.free()
}

// An unrelated host with a rotated counter, a translated item and its own economy.
import { Town, Grid, shoplifting, shelfFront, addPerson } from '../../../ruckus/web/index.js'
import { TownResidents } from '../../../betternpc/web/index.js'
{
  const grid = Grid.from({ bounds: [-20, -20, 20, 20], at: () => 'foot' })
  const town = new Town({
    grid,
    places: [{ id: 'atelier', kind: 'hardware', at: [0, 0, 0] }],
    hour: 12,
    set: { crowd: 0 },
  })
  const place = town.byId.get('atelier')
  const player = town.addPlayer({ x: 1, z: 0 })
  const clerk = addPerson(town, { x: 2, z: 0, role: 'clerk', place: place.id, does: 'stand', a: Math.PI / 2 })
  const lines = []
  const residents = new TownResidents(town, {
    names: ['Lou'],
    lines: { clerk: 'Bonjour', stop: 'Stop !' },
    onLine: (l) => lines.push(l.text),
  })
  residents.bind(place, [clerk])
  town.observes = (q, x, z) => residents.canSee(q, { x, z })
  assert.equal(residents.talk(player).text, 'Bonjour')
  const shelves = [shelfFront((x, z) => [z, -x], 3, 0.4, 'paint')]
  const action = shoplifting(town, player, {
    catalog: { paint: ['Peinture', 23] },
    location: () => ({ place, shelves }),
  })
  let alarms = 0
  town.on('alarm', () => alarms++)
  assert.ok(action.start())
  town.time += 3
  action.update()
  action.update()
  assert.equal(alarms, 1)
  assert.equal(player.loot[0].what, 'Peinture')
  assert.deepEqual(lines, ['Bonjour', 'Stop !'])
  assert.equal(residents.talk(player, clerk).key, 'distrust')
  assert.doesNotThrow(() => JSON.stringify(town.save()))
  residents.dispose()
  console.log('Verified translated shelf, single alarm, resident memory and serialization')
}
