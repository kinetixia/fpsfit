import test from 'node:test'
import assert from 'node:assert/strict'
import { PerspectiveCamera, Vector3, Scene } from 'three'
import { mkdtemp, readFile, writeFile, rm } from 'node:fs/promises'
import { join } from 'node:path'
import { tmpdir } from 'node:os'
import { pack } from '../src/pack.mjs'
import { archiveReader } from '../web/archive.js'
import { deviceBudget, viewVolume } from '../web/view.js'
import { block, district } from '../web/district.js'

test('turning, changing FOV and crossing a sector edge preserve visible geometry', () => {
  const camera = new PerspectiveCamera(60, 1, 0.1, 150),
    v = viewVolume()
  const check = () => {
    camera.updateMatrixWorld()
    return v.update(camera, camera.position, camera.getWorldDirection(new Vector3()))
  }
  assert.ok(check())
  assert.ok(!check())
  assert.ok(v.visible([-12, 0, -12, 1, 1, -9]))
  assert.ok(!v.visible([9, 0, -12, 12, 1, -9]))
  assert.ok(!v.visible([-2, 0, 9, 2, 1, 11]))
  camera.fov = 110
  camera.updateProjectionMatrix()
  assert.ok(check())
  assert.ok(v.visible([9, 0, -12, 12, 1, -9]))
  camera.rotation.y = Math.PI
  assert.ok(check())
  assert.ok(v.visible([-2, 0, 9, 2, 1, 11]))
  assert.ok(deviceBudget({}).memory < 200e6)
  assert.ok(deviceBudget({ deviceMemory: 2 }).memory < 120e6)
})
test('pack can read one compressed tile with HTTP range, reject a full-body reply and cancel', async (t) => {
  const root = await mkdtemp(join(tmpdir(), 'archive-')),
    out = join(root, 'out')
  t.after(() => rm(root, { recursive: true }))
  const manifest = { format: 'sectors', version: 1, kit: 'kit', sectors: [{ data: { file: 'data' } }] }
  await writeFile(join(root, 'world.json'), JSON.stringify(manifest))
  await writeFile(join(root, 'kit'), '!'.repeat(1024))
  await writeFile(join(root, 'data'), '{"solids":[]}')
  const size = await pack(join(root, 'world.json'), out)
  assert.equal(size.count, 2)
  assert.ok(size.bytes < size.raw)
  const { archive } = JSON.parse(await readFile(join(out, 'world.json')))
  const bytes = await readFile(join(out, archive.file))
  const reader = archiveReader(archive, 'https://example.org/')
  const mock = t.mock.method(globalThis, 'fetch', async (_, opt) => {
    const [a, b] = opt.headers.Range.slice(6).split('-').map(Number)
    assert.ok(a > 0)
    return new Response(bytes.subarray(a, b + 1), {
      status: 206,
      headers: { 'Content-Range': 'bytes ' + a + '-' + b + '/' + bytes.length },
    })
  })
  assert.deepEqual(await (await reader.get('data')).json(), { solids: [] })
  await assert.rejects(reader.get('data', AbortSignal.abort()), { name: 'AbortError' })
  mock.mock.mockImplementation(async () => new Response(bytes))
  await assert.rejects(reader.get('data'), /byte ranges/)
  reader.stop()
})
test('an endless drive retires the distant colliders and restores the same blocks', () => {
  const scene = new Scene(),
    live = new Set(),
    physics = {
      addGround(a) {
        live.add(a)
        return a
      },
      removeGround(a) {
        live.delete(a)
      },
    }
  const area = district(scene, physics)
  area.update({ x: 0, z: 0 })
  assert.equal(area.pass(0, 0), null)
  area.update({ x: 6500, z: 0 })
  assert.equal(live.size, 25)
  const [x, , z] = block(101, 0)[0].position
  assert.equal(area.pass(x, z), false)
  area.update({ x: 0, z: 0 })
  area.update({ x: 6500, z: 0 })
  assert.equal(area.pass(x, z), false)
  area.dispose()
  assert.equal(live.size, 0)
})
test('a knocked-down lamp keeps its new transform when starting from a save', async () => {
  const { openWorld } = await import('../web/three.js')
  const camera = new PerspectiveCamera()
  const data = { solids: [], props: [{ position: [3, 0, -3], rotation: [0, 0, 0, 1], kind: 'lamp', shape: 'lamp' }] }
  const file = {
    format: 'sectors',
    version: 1,
    size: 64,
    sectors: [
      {
        id: '0_-1',
        box: [0, 0, -64, 64, 6, 0],
        data: { file: 'data:application/json;base64,' + Buffer.from(JSON.stringify(data)).toString('base64') },
      },
    ],
  }
  const start = () => openWorld(structuredClone(file), { scene: new Scene(), camera })
  const first = await start()
  assert.ok(await first.settle({ timeout: 2 }))
  const lamp = first.props[0]
  lamp.object.rotation.x = 1.5
  first.sync(lamp)
  const saved = JSON.parse(JSON.stringify(first.saveProps()))
  first.dispose()
  const next = await start()
  next.restoreProps(saved)
  assert.ok(await next.settle({ timeout: 2 }))
  assert.ok(Math.abs(next.props[0].object.rotation.x - 1.5) < 0.00001)
  next.dispose()
})
