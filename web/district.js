import * as T from 'three'

// Seeded extension for fictional maps with a flat perimeter at y=0.
export function block(i, j, seed = 1) {
  let state = Math.imul(i, 73856093) ^ Math.imul(j, 19349663) ^ seed
  const random = () => (state = (Math.imul(state, 1664525) + 1013904223) >>> 0) / 4294967296
  const houses = []
  for (let a = 0; a < 3; a++)
    for (let b = 0; b < 3; b++) {
      if (random() < 0.18) continue
      const h = 3 * (3 + Math.floor(random() * 6))
      houses.push({
        position: [64 * i + 15 + a * 17, h / 2, 64 * j + 15 + b * 17],
        box: [12 + random() * 4, h, 12 + random() * 4],
        surface: 'Concrete',
      })
    }
  return houses
}
export function district(scene, physics, { radius = 2, seed = 1 } = {}) {
  const pool = new Map(),
    shape = new T.BoxGeometry(),
    m = new T.Matrix4(),
    v = new T.Vector3(),
    q = new T.Quaternion(),
    k = new T.Vector3()
  const wall = new T.MeshStandardMaterial({ color: 0x978776 })
  wall.onBeforeCompile = (shader) => {
    shader.vertexShader =
      'varying vec3 districtP;\n' +
      shader.vertexShader.replace(
        '#include <project_vertex>',
        '#include <project_vertex>\n districtP=(instanceMatrix*vec4(transformed,1.)).xyz;'
      )
    shader.fragmentShader =
      'varying vec3 districtP;\n' +
      shader.fragmentShader.replace(
        '#include <emissivemap_fragment>',
        `#include <emissivemap_fragment>
    vec2 win=vec2(districtP.x+districtP.z,districtP.y)/3.;
    vec2 edge=abs(fract(win)-.5);
    float lit=step(.73,fract(sin(dot(floor(win),vec2(23.74,7.53)))*758.323));
    if(edge.x<.22&&edge.y<.29&&abs(normal.y)<.98){diffuseColor.rgb*=.25;totalEmissiveRadiance+=vec3(.85,.51,.21)*lit;}`
      )
  }
  const ground = new T.MeshStandardMaterial({ color: 0x333943, roughness: 0.5 })
  const inside = (x, z) => Math.max(x, z) < 64 && Math.min(x, z) >= -64
  const key = (x, z) => Math.floor(x / 64) + ',' + Math.floor(z / 64)
  let current = ''
  return {
    update(p) {
      if (current === key(p.x, p.z)) return
      current = key(p.x, p.z)
      const x = Math.floor(p.x / 64),
        z = Math.floor(p.z / 64)
      for (const [id, b] of pool)
        if (Math.max(Math.abs(x - b.i), Math.abs(z - b.j)) > radius) {
          pool.delete(id)
          scene.remove(b.group)
          physics.removeGround(b.body)
          b.houses.dispose()
        }
      for (let i = x - radius; i <= x + radius; i++)
        for (let j = z - radius; j <= z + radius; j++) {
          const id = i + ',' + j
          if (inside(i * 64, j * 64) || pool.has(id)) continue
          const parts = block(i, j, seed),
            group = new T.Group(),
            houses = new T.InstancedMesh(shape, wall, parts.length)
          parts.forEach((s, n) => houses.setMatrixAt(n, m.compose(v.fromArray(s.position), q, k.fromArray(s.box))))
          const base = new T.Mesh(shape, ground)
          base.position.set(64 * i + 32, -0.25, 64 * j + 32)
          base.scale.set(64, 0.5, 64)
          group.add(houses, base)
          scene.add(group)
          const body = physics.addGround([
            ...parts,
            { position: base.position.toArray(), box: base.scale.toArray(), surface: 'Asphalt' },
          ])
          pool.set(id, { group, houses, parts, i, j, body })
        }
    },
    pass(x, z, r = 0.45) {
      if (inside(x, z)) return null
      const tile = pool.get(key(x, z))
      return (
        !!tile &&
        !tile.parts.some(
          (b) => Math.abs(x - b.position[0]) < b.box[0] / 2 + r && Math.abs(z - b.position[2]) < b.box[2] / 2 + r
        )
      )
    },
    dispose() {
      for (const b of pool.values()) {
        scene.remove(b.group)
        physics.removeGround(b.body)
        b.houses.dispose()
      }
      pool.clear()
      shape.dispose()
      wall.dispose()
      ground.dispose()
    },
  }
}
