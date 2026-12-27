import { test } from 'node:test'
import assert from 'node:assert/strict'
import { Sectors } from '../web/sectors.js'
test('bounded work and age eviction protect visible tiles', () => {
  const frame = { level: 3 }
  const dropped = []
  const s = new Sectors({ frame, idleSeconds: 2, world: { sectors: [] }, budget: 1, load: () => ({}), drop: t => dropped.push(t) })
  s.update({x:0,y:0,z:0}, 0.1)
  assert.equal(s.room, 0.6)
  const entry = key => ({key, state:'ready',thing:key,used:0,bytes:0})
  s.slots.set('old',entry('old'))
  s.slots.set('active',entry('active'))
  s.shown.add(s.slots.get('active'))
  s.time = 3
  s.tidy()
  assert.deepEqual(dropped,['old'])
  assert.equal(s.slots.size,1)
})

import { openWorld } from '../web/three.js'
import { Scene, PerspectiveCamera, Group, Mesh, BoxGeometry } from 'three'
test('openWorld shares the budget and only prepares exclusive geometry once', async () => {
  const frame={level:2}, camera=new PerspectiveCamera(), scene=new Scene()
  const selected=[]
  const world=await openWorld({format:'sectors',version:1,size:64,sectors:[]},{
    scene,camera,frame,idleSeconds:2.5,packetize:(three,mesh)=>selected.push(mesh)
  })
  const group=new Group(), shared=new BoxGeometry(), unique=new Mesh(new BoxGeometry())
  group.add(new Mesh(shared),new Mesh(shared),unique)
  Array.from(world.sectors.prepare(group,{},'near'))
  assert.equal(world.sectors.frame,frame)
  assert.equal(world.sectors.idleSeconds,2.5)
  assert.deepEqual(selected,[unique])
  world.dispose()
})
