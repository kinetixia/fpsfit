import test from 'node:test'
import assert from 'node:assert/strict'
import { foliageStream } from '../web/sectors.js'
test('negative cells decode from sliced data, expire, and ignore late delivery', async () => {
  const cells = new Map(),
    field = { kinds: new Map([['lime', { at: cells }]]) }
  const raw = new Uint8Array(20).subarray(8)
  raw.set([10, 0, 20, 0, 0, 32, 32, 0, 128, 64, 32, 255])
  const s = foliageStream({ field, height: () => 5, files: new Set(['-1_0', '50_0']), load: () => raw })
  await s.warm(-191, 2)
  const c = cells.get(-8 * 4096)
  assert.equal(c.mats[12], -191)
  assert.ok(Math.abs(c.mats[13] - 4.95) < 1e-5)
  assert.deepEqual([...c.cols], [1, 0.5, 0.25])
  await s.warm(9601, 2)
  assert.equal(s.size, 1)
  assert.equal(cells.size, 1)
  assert.equal(s.add('-1_0', raw), false)
  s.dispose()
  assert.equal(cells.size, 0)
  assert.equal(s.add('50_0', raw), false)
})
import * as T from 'three'
import { instanceClipper } from '../web/sectors.js'
test('a draw before the first field update safely skips unprepared meshes', () => {
  const mesh = { count: 0, cap: 8 }
  const field = { kinds: new Map([['lime', { mesh: [mesh] }]]), epoch: 0 }
  const clip = instanceClipper(T, field, new T.Frustum(), new T.Matrix4(), () => false, {})
  clip(new T.Vector3())
  assert.equal(mesh.visible, false)
})
