// Local pages store one 12-byte plant record: decimetre X/Z, type, scale X/Y,
// turn, linear RGB and signed vertical offset. No global forest scan on movement.
export const species = [
  'lime',
  'birch',
  'pine',
  'spruce',
  'fruit',
  'shrub',
  'petals',
  'fern',
  'tall',
  'wild',
  'reed',
  'lily',
  'stump',
  'rock',
  'log',
  'shroom',
  'bush',
  'thuja',
]
export function foliageStream({ files, field, height, load, plants = species, frame, onError = () => {} }) {
  const pages = new Map(),
    pending = new Map(),
    retries = new Map()
  let x = Infinity,
    z = Infinity,
    order = [],
    cursor = 0,
    stopped = false
  const distance = (i, j) => Math.hypot(i * 192 + 96 - x, j * 192 + 96 - z)
  function add(key, raw) {
    if (stopped || pages.has(key) || !files.has(key)) return false
    if (!/^-?\d+_-?\d+$/.test(key) || !(raw instanceof Uint8Array) || raw.length % 12) throw new Error('Invalid foliage page')
    const [i, j] = key.split('_').map(Number)
    if (distance(i, j) >= 535) return false
    const data = new DataView(raw.buffer, raw.byteOffset, raw.byteLength),
      size = raw.length / 12
    const cells = new Set(),
      mats = new Float32Array(size * 16),
      cols = new Float32Array(size * 3)
    for (let n = 0; n < size; n++) {
      const t = n * 12,
        dx = data.getUint16(t, true),
        dz = data.getUint16(t + 2, true)
      if (dx >= 1920 || dz >= 1920) continue
      const x = i * 192 + dx * 0.1,
        z = j * 192 + dz * 0.1,
        k = field.kinds.get(plants[raw[t + 4]])
      if (!k) continue
      const angle = raw[t + 7] / 40.74,
        sx = raw[t + 5] / 32,
        sy = raw[t + 6] / 32,
        c = Math.cos(angle) * sx,
        a = Math.sin(angle) * sx
      const o = n * 16
      mats[o] = c
      mats[o + 2] = -a
      mats[o + 5] = sy
      mats[o + 8] = a
      mats[o + 10] = c
      mats[o + 12] = x
      mats[o + 13] = height(x, z) + data.getInt8(t + 11) * 0.05
      mats[o + 14] = z
      mats[o + 15] = 1
      for (let q = 0; q < 3; q++) cols[n * 3 + q] = raw[t + 8 + q] / 128
      const grid = (i * 8 + Math.floor(dx / 240)) * 4096 + j * 8 + Math.floor(dz / 240)
      let cell = k.at.get(grid)
      if (!cell) {
        cell = { k, grid, mats, cols, ids: [] }
        k.at.set(grid, cell)
        cells.add(cell)
      }
      if (cell.mats === mats) cell.ids.push(n)
    }
    pages.set(key, { i, j, cells })
    field.changed = true
    return true
  }
  function remove(key, p) {
    for (const c of p.cells) if (c.k.at.get(c.grid) === c) c.k.at.delete(c.grid)
    pages.delete(key)
    field.changed = true
  }
  function request(key) {
    const job = Promise.resolve()
      .then(() => load(key))
      .then((raw) => {
        if (raw instanceof Uint8Array) add(key, raw)
        if (!pages.has(key) && !stopped && distance(...key.split('_').map(Number)) < 535) throw new Error('Missing foliage data')
      })
      .catch((err) => {
        if (stopped) return
        onError(err, key)
        const n = (retries.get(key) || 0) + 1
        retries.set(key, n)
        if (n < 3 && distance(...key.split('_').map(Number)) < 455) order.push({ key, d: 455 })
      })
      .finally(() => pending.delete(key))
    pending.set(key, job)
    return job
  }
  function update(px, pz) {
    if (stopped || !Number.isFinite(px) || !Number.isFinite(pz)) return 0
    if (Math.abs(x - px) + Math.abs(z - pz) > 35) {
      x = px
      z = pz
      order = []
      cursor = 0
      retries.clear()
      for (const [key, p] of pages) if (distance(p.i, p.j) >= 535) remove(key, p)
      for (let i = Math.floor((x - 360) / 192); i <= Math.floor((x + 360) / 192); i++)
        for (let j = Math.floor((z - 360) / 192); j <= Math.floor((z + 360) / 192); j++) {
          const key = i + '_' + j,
            d = distance(i, j)
          if (d < 455 && files.has(key) && !pages.has(key) && !pending.has(key)) order.push({ key, d })
        }
      order.sort((a, b) => a.d - b.d)
    }
    if (pending.size < (frame?.level === 3 ? 1 : 2) && cursor < order.length) request(order[cursor++].key)
    return pages.size
  }
  async function warm(px, pz, radius = 245) {
    update(px, pz)
    await Promise.all(pending.values())
    while (!stopped && order[cursor]?.d < radius) await request(order[cursor++].key)
  }
  function dispose() {
    stopped = true
    order = []
    retries.clear()
    for (const [key, p] of pages) remove(key, p)
  }
  return {
    add,
    update,
    warm,
    dispose,
    get size() {
      return pages.size
    },
  }
}
// Instance clipping uses a cached world-space sphere per placement.
export function instanceClipper(THREE, field, lensFrustum, vp, masked, counts) {
  const propBox = new THREE.Box3(),
    propSphere = new THREE.Sphere(),
    worldM = new THREE.Matrix4(),
    oldVP = new THREE.Matrix4()
  let lastEpoch = -1
  return function clipProps(eye, force = false) {
    if (!force && lastEpoch === field.epoch && oldVP.equals(vp)) return
    lastEpoch = field.epoch
    oldVP.copy(vp)
    let passed = 0,
      rejected = 0
    for (const k of field.kinds.values())
      for (const m of k.mesh) {
        if (!m.available || !m.selected) { m.count = 0; m.visible = false; m.lastCount = 0; continue }
        const geo = m.geometry
        if (!geo.boundingSphere) geo.computeBoundingSphere()
        let n = 0,
          dirty = m.reset
        const bounds = (m.bounds ??= new Float32Array(m.cap * 4))
        for (let i = 0; i < m.available; i++) {
          const j = m.pool[i],
            offset = j * 16,
            src = k.tile ? m.refs[i] : k
          if (!src.mats[offset + 15]) continue
          const o = i * 4
          if (m.reset || !bounds[o + 3]) {
            worldM.fromArray(src.mats, offset)
            propSphere.copy(geo.boundingSphere).applyMatrix4(worldM)
            propSphere.radius += 0.35
            propSphere.center.toArray(bounds, o)
            bounds[o + 3] = propSphere.radius
          } else {
            propSphere.center.fromArray(bounds, o)
            propSphere.radius = bounds[o + 3]
          }
          if (!lensFrustum.intersectsSphere(propSphere) || masked(propSphere.getBoundingBox(propBox), eye)) {
            rejected++
            continue
          }
          if (m.reset || m.selected[n] !== i) {
            dirty = true
            m.selected[n] = i
            const a = m.instanceMatrix.array,
              b = m.instanceColor.array
            for (let s = 0; s < 16; s++) a[n * 16 + s] = src.mats[offset + s]
            for (let s = 0; s < 3; s++) b[n * 3 + s] = src.cols[j * 3 + s]
          }
          n++
        }
        m.reset = false
        passed += n
        m.count = n
        m.visible = n > 0
        if (dirty && n)
          for (const [a, s] of [
            [m.instanceMatrix, 16],
            [m.instanceColor, 3],
          ]) {
            a.clearUpdateRanges()
            a.addUpdateRange(0, n * s)
            a.needsUpdate = true
          }
        if (n < m.cap) m.selected.fill(-1, n, Math.min(m.lastCount || 0, m.cap))
        m.lastCount = n
      }
    counts.instances = passed
    counts.rejectedInstances = rejected
  }
}
