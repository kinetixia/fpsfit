import { PerspectiveCamera, Vector3 } from 'three'
import { Sectors } from '../web/sectors.js'
import { viewVolume } from '../web/view.js'
import assert from 'node:assert/strict'

async function run(cull) {
  const volume = viewVolume(),
    camera = new PerspectiveCamera(65, 16 / 9, 0.1, 1500)
  const tiles = []
  for (let i = -15; i < 15; i++)
    for (let j = -15; j < 15; j++)
      tiles.push({
        id: i + '_' + j,
        box: [i * 64, 0, j * 64, (i + 1) * 64, 30, (j + 1) * 64],
        near: { bytes: 300000 },
        far: { bytes: 50000 },
        data: { bytes: 10000 },
      })
  let meshes = 0,
    ground = 0,
    frames = 0,
    visible = 0
  const world = new Sectors({
    world: { size: 64, sectors: tiles },
    inView: cull ? volume.stream : null,
    load: async (t, l) => {
      if (l === 'data') ground++
      else meshes++
      return {}
    },
    loads: 64,
    now: () => 0,
  })
  for (let i = 0; i < 36; i++) {
    camera.position.set(1 + i * 3, 2, 1 - i * 4)
    camera.rotation.y = i * 0.012
    camera.updateMatrixWorld()
    const eye = camera.position,
      dir = camera.getWorldDirection(new Vector3())
    if (volume.update(camera, eye, dir)) world.dirty = true
    for (let n = 0; n < 100; n++) {
      world.update(eye, n === 0 ? 1 / 30 : 0, dir)
      await new Promise((resolve) => setImmediate(resolve))
      if (!world.missing) break
    }
    assert.equal(world.missing, 0)
    const shown = new Set(Array.from(world.shown, (s) => s.tile.id))
    for (const tile of tiles) if (volume.visible(tile.box)) assert.ok(shown.has(tile.id), tile.id)
    frames += shown.size
    visible += tiles.filter((t) => volume.visible(t.box)).length
  }
  world.dispose()
  return { meshes, ground, frames, visible }
}
const before = await run(false),
  after = await run(true)
assert.equal(before.ground, after.ground)
assert.ok(after.meshes < before.meshes)
console.log({ before, after })
