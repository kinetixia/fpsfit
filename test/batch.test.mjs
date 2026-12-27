import test from 'node:test'
import assert from 'node:assert/strict'
import * as T from 'three'
import { staticPage } from '../web/sectors.js'
test('paged static geometry culls per camera, recycles spans and falls back on overflow', () => {
  const scene = new T.Scene(),
    mat = new T.MeshBasicMaterial(),
    page = staticPage(T, scene, 8, 12)
  const tile = (z) => new T.Mesh(new T.PlaneGeometry().translate(0, 0, z), mat)
  const a = tile(-3),
    b = tile(3),
    c = tile(-2)
  for (const m of [a, b, c]) page.show(m)
  assert.equal(page.size, 2)
  assert.equal(c.parent, scene)
  const cam = new T.PerspectiveCamera(),
    g = page.mesh.geometry
  const select = (y) => {
    cam.rotation.y = y
    cam.updateMatrixWorld()
    page.mesh.onBeforeRender(null, scene, cam)
    return [...g.index.array.slice(0, g.drawRange.count)]
  }
  assert.deepEqual(select(0), [0, 2, 1, 2, 3, 1])
  assert.deepEqual(select(Math.PI), [4, 6, 5, 6, 7, 5])
  assert.deepEqual(select(0), [0, 2, 1, 2, 3, 1])
  page.show(c, false)
  page.show(b, false)
  page.show(c)
  assert.equal(select(0).length, 12)
  page.show(a, false)
  page.show(c, false)
  assert.equal(page.mesh.visible, false)
  page.show(a)
  page.dispose()
  assert.equal(scene.children.length, 0)
})
