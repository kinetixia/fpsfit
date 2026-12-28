import test from 'node:test'
import assert from 'node:assert/strict'
import { graphicsSettings, graphicsDefaults } from '../web/sectors.js'
import { Pilot } from '../web/pilot.js'
test('settings use the same validated defaults, persist and survive blocked storage', () => {
  let raw = '{"shadows":1,"distance":-10,"junk":true}'
  const storage = {
    getItem: () => raw,
    setItem: (_, s) => {
      raw = s
    },
  }
  const setup = () => graphicsSettings('g', storage)
  const g = setup()
  assert.deepEqual(g.value, graphicsDefaults)
  let calls = 0
  const off = g.subscribe(() => calls++)
  g.change({ shadows: true, distance: 420 })
  assert.equal(setup().value.shadows, true)
  assert.equal(setup().value.distance, 420)
  off()
  g.reset()
  assert.equal(calls, 2)
  assert.deepEqual(setup().value, graphicsDefaults)
  graphicsSettings('g', {
    getItem() {
      throw Error()
    },
    setItem() {
      throw Error()
    },
  }).reset()
})
test('slow frames do not change manual settings', () => {
  const renderer = { shadowMap: { enabled: true, autoUpdate: true }, setPixelRatio: assert.fail }
  const p = new Pilot({ renderer, world: { sectors: { waiting: 0 }, reach: { near: 45, fine: 2 } } })
  for (let i = 0; i < 400; i++) p.sample({ cpu: 100, gpu: 100, gap: 120 })
  assert.deepEqual(p.switches, [])
  assert.equal(renderer.shadowMap.autoUpdate, true)
})
import { deviceBudget } from '../web/view.js'
test('device memory affects scheduling but never draw distance', () => {
  const end = graphicsDefaults.distance
  for (const device of [{}, { deviceMemory: 2 }, { deviceMemory: 8 }, { maxTouchPoints: 5 }]) {
    assert.equal(deviceBudget(device).end, end)
  }
})
test('projects choose view ranges and defaults without unnecessary updates', () => {
  const prefs = graphicsSettings('island', {}, { distances: [20, 40], defaults: { grass: false, distance: 40 } })
  let calls = 0
  prefs.subscribe(() => calls++)
  prefs.change({ distance: 40 })
  assert.equal(calls, 1)
  prefs.change({ distance: 20 })
  assert.equal(prefs.value.distance, 20)
  prefs.reset()
  assert.equal(prefs.value.distance, 40)
  assert.equal(prefs.value.grass, false)
  assert.equal(calls, 3)
  assert.throws(() => graphicsSettings('x', {}, { distances: [NaN, -1] }), RangeError)
})
