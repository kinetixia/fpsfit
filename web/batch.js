// Fixed memory page for opaque, world-space, static terrain or pavement.
// A full page falls back to ordinary meshes. Never lose a sector on overflow.
// The caller owns source geometries, their optional packet selector and material.
export function staticPage(T, scene, capacity = 32768, indices = capacity * 2) {
  const sources = new Map(),
    slots = [{ base: 0, size: capacity }]
  let proxy,
    layout,
    total = 0
  const vp = new T.Matrix4(),
    lens = new T.Frustum()
  function describe(g) {
    return Object.entries(g.attributes).map(([name, a]) => {
      const packed = a.isInterleavedBufferAttribute,
        stride = packed ? a.data.stride : a.itemSize
      return { name, stride, packed, offset: a.offset || 0, size: a.itemSize, norm: a.normalized, type: a.array?.constructor }
    })
  }
  function init(m, attrs) {
    layout = attrs
    const g = new T.BufferGeometry()
    for (const a of attrs) {
      const array = new a.type(capacity * a.stride)
      const attr = a.packed
        ? new T.InterleavedBufferAttribute(new T.InterleavedBuffer(array, a.stride), a.size, a.offset, a.norm)
        : new T.BufferAttribute(array, a.size, a.norm)
      ;(a.packed ? attr.data : attr).setUsage(T.DynamicDrawUsage)
      g.setAttribute(a.name, attr)
    }
    const Index = capacity <= 65535 ? Uint16Array : Uint32Array
    g.setIndex(new T.BufferAttribute(new Index(indices), 1).setUsage(T.DynamicDrawUsage))
    proxy = new T.Mesh(g, m.material)
    proxy.layers.mask = m.layers.mask
    proxy.receiveShadow = m.receiveShadow
    proxy.renderOrder = m.renderOrder
    proxy.matrixAutoUpdate = false
    proxy.frustumCulled = false // individual source frusta below, including grass-mask cameras
    proxy.onBeforeRender = select
    scene.add(proxy)
  }
  function select(renderer, world, camera) {
    lens.setFromProjectionMatrix(
      vp.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse),
      camera.coordinateSystem,
      camera.reversedDepth
    )
    const dst = proxy.geometry.index
    let used = 0,
      first = Infinity,
      end = 0
    for (const [m, s] of sources) {
      if (!lens.intersectsObject(m)) {
        s.offset = -1
        continue
      }
      const g = m.geometry
      m.onBeforeRender(renderer, world, camera, g, m.material, null)
      const start = g.drawRange.start,
        n = Math.max(0, Math.min(s.length - start, g.drawRange.count))
      if (!n) {
        s.offset = -1
        continue
      }
      if (s.offset !== used || s.version !== g.index?.version || s.start !== start || s.n !== n) {
        const src = g.index?.array
        for (let i = 0; i < n; i++) dst.array[used + i] = s.base + (src ? src[start + i] : start + i)
        s.offset = used
        s.version = g.index?.version
        s.start = start
        s.n = n
        first = Math.min(first, used)
        end = used + n
      }
      used += n
    }
    proxy.geometry.setDrawRange(0, used)
    if (end > first) {
      dst.clearUpdateRanges()
      dst.addUpdateRange(first, end - first)
      dst.needsUpdate = true
    }
  }
  function hide(m) {
    const s = sources.get(m)
    if (!s) {
      if (m.parent === scene) scene.remove(m)
      return
    }
    sources.delete(m)
    total -= s.length
    slots.push({ base: s.base, size: s.size })
    slots.sort((a, b) => a.base - b.base)
    for (let i = slots.length - 1; i > 0; i--) {
      const a = slots[i - 1],
        b = slots[i]
      if (a.base + a.size === b.base) {
        a.size += b.size
        slots.splice(i, 1)
      }
    }
    if (!sources.size) proxy.visible = false
  }
  function show(m, on = true) {
    if (!m) return
    if (!on) return hide(m)
    if (sources.has(m) || m.parent) return
    const g = m.geometry,
      size = g.attributes.position.count,
      length = g.index?.count ?? size,
      attrs = describe(g)
    const slot = slots.find((s) => s.size >= size)
    m.updateMatrixWorld(true)
    if (
      !slot ||
      total + length > indices ||
      m.isInstancedMesh ||
      m.isSkinnedMesh ||
      m.castShadow ||
      Array.isArray(m.material) ||
      m.material.transparent ||
      g.groups.length ||
      !m.matrixWorld.equals(new T.Matrix4()) ||
      attrs.some((a) => !a.type || g.attributes[a.name].count !== size) ||
      (proxy &&
        (m.material !== proxy.material ||
          m.renderOrder !== proxy.renderOrder ||
          m.layers.mask !== proxy.layers.mask ||
          m.receiveShadow !== proxy.receiveShadow ||
          attrs.length !== layout.length ||
          layout.some((a, i) => Object.keys(a).some((k) => a[k] !== attrs[i][k]))))
    ) {
      scene.add(m)
      return
    }
    if (!proxy) init(m, attrs)
    proxy.visible = true
    const base = slot.base
    for (const a of attrs) {
      const attr = proxy.geometry.attributes[a.name],
        buf = a.packed ? attr.data : attr
      buf.array.set(g.attributes[a.name].array, base * a.stride)
      buf.addUpdateRange(base * a.stride, size * a.stride)
      buf.needsUpdate = true
    }
    sources.set(m, { base, size, length, offset: -1 })
    slot.size -= size
    slot.base += size
    total += length
    if (!slot.size) slots.splice(slots.indexOf(slot), 1)
  }
  return {
    show,
    get mesh() {
      return proxy
    },
    get size() {
      return sources.size
    },
    dispose() {
      proxy?.removeFromParent()
      proxy?.geometry.dispose()
      sources.clear()
      slots.splice(0, slots.length, { base: 0, size: capacity })
      total = 0
      proxy = null
    },
  }
}
