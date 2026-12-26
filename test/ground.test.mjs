import test from 'node:test'
import assert from 'node:assert/strict'
import { Sectors } from '../web/sectors.js'
import { solidWorld } from '../web/kimpact.js'
import { openWorld } from '../web/three.js'

test('collision failures stay pending after five attempts and recover online', async () => {
  let tries = 0,
    online = false
  const sectors = new Sectors({
    world: { size: 64, sectors: [{ id: '0_0', box: [0, 0, 0, 64, 5, 64], data: {} }] },
    load: async () => {
      tries++
      if (!online) throw Error('offline')
      return {}
    },
  })
  const frame = async () => {
    sectors.update({ x: 1, y: 1, z: 1 }, 1)
    await new Promise((resolve) => setImmediate(resolve))
  }
  while (tries < 5 && sectors.time < 40) await frame()
  await frame()
  assert.equal(tries, 5)
  assert.equal(sectors.solid(1, 1), false)
  assert.equal(sectors.missing, 1)
  assert.equal(sectors.solid(-1, 1), true)
  online = true
  sectors.retryData()
  for (let i = 0; i < 4; i++) await frame()
  assert.equal(sectors.solid(1, 1), true)
  assert.equal(sectors.missing, 0)
  sectors.dispose()
})

test('10,000 sectors and back keep pauses local, including partially built ground', () => {
  const handlers = {},
    holes = new Set(),
    focus = { x: 1, z: 1 }
  const tile = (i, j) => ({ i, j, id: i + '_' + j, entry: { data: {} } })
  let finish
  const physics = {
    reach: 170,
    focus,
    pause: (b) => holes.add(b),
    resume: (b) => holes.delete(b),
    addGround(_, options) {
      const g = { ready: false }
      finish = () => {
        g.ready = true
        options.done()
      }
      return g
    },
    removeGround() {},
  }
  const world = {
    sectors: { size: 64, tile },
    reach: { data: 96 },
    on: (k, f) => (handlers[k] = f),
    off() {},
    ready: () => true,
  }
  const link = solidWorld(world, physics)
  for (let step = 0; step < 20000; step++) {
    const i = step < 10000 ? step : 19999 - step,
      t = tile(i, 0)
    focus.x = i * 64 + 1
    handlers.data(t, { solids: [], props: [] })
    link.update()
    assert.equal(holes.size, 1)
    finish()
    assert.equal(holes.size, 0)
    handlers.gone(t)
    assert.equal(holes.size, 1)
  }
  link.remove()
  assert.equal(holes.size, 0)
  assert.equal(physics.reach, 170)
})

test('invalid sector files fail before the scene is modified', async () => {
  const tile = { id: '0_0', box: [0, 0, 0, 64, 1, 64] }
  for (const sectors of [[tile, tile], [{ ...tile, data: {} }], [{ ...tile, box: [0] }]]) {
    await assert.rejects(openWorld({ format: 'sectors', version: 1, size: 64, sectors }), /sector|file/)
  }
})

test('long trips keep loaded data and memory bounded after eviction', async () => {
  const size = 64
  let alive = 0
  const sectors = new Sectors({
    size,
    reach: { data: 64, end: 96 },
    memory: 150000,
    world: () => ({ data: { bytes: 1024 } }),
    load: async () => {
      alive++
      return new Uint8Array(1024)
    },
    drop: () => {
      alive--
    },
  })
  for (let i = 0; i < 2500; i++) {
    sectors.update({ x: i * size * 2, y: 0, z: 0 }, 0.1)
    await new Promise((resolve) => setImmediate(resolve))
    assert.ok(sectors.bytes <= sectors.memory)
    assert.ok(alive < 50)
    assert.ok(sectors.known.size <= 20000)
  }
  sectors.dispose()
  assert.equal(alive, 0)
  assert.equal(sectors.bytes, 0)
})
