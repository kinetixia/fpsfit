import { graphicsDefaults } from './graphics.js'
import { Frustum, Matrix4, Sphere, Vector3 } from 'three'

// Test a sector's actual bounds, including any geometry crossing the tile edges.
export function intersects(planes, b, pad = 0) {
  for (const plane of planes) {
    const n = plane.normal
    if (n.x * b[n.x < 0 ? 0 : 3] + n.y * b[n.y < 0 ? 1 : 4] + n.z * b[n.z < 0 ? 2 : 5] + plane.constant < -pad)
      return false
  }
  return true
}

export function viewVolume() {
  const projection = new Matrix4(),
    frustum = new Frustum(),
    sphere = new Sphere()
  const previous = new Matrix4(),
    lastDirection = new Vector3(),
    lastPosition = new Vector3()
  let initialized = false
  return {
    update(camera, eye, direction) {
      frustum.setFromProjectionMatrix(projection.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse))
      // Replan before crossing the streaming margin, even when turning in place.
      if (
        initialized &&
        previous.equals(camera.projectionMatrix) &&
        direction.dot(lastDirection) > 0.999 &&
        eye.distanceToSquared(lastPosition) < 4
      )
        return false
      initialized = true
      previous.copy(camera.projectionMatrix)
      lastDirection.copy(direction)
      lastPosition.copy(eye)
      return true
    },
    stream: (box, distance) => intersects(frustum.planes, box, 10 + distance * 0.16),
    visible: (box) => intersects(frustum.planes, box, 0.1),
    prop(object, bounds) {
      sphere.copy(bounds).applyMatrix4(object.matrix)
      return frustum.intersectsSphere(sphere)
    },
  }
}

export function deviceBudget(device = globalThis.navigator) {
  const mobile = device?.maxTouchPoints > 0 || /Android|iPhone|iPad/i.test(device?.userAgent ?? '')
  const gb = device?.deviceMemory
  if (gb && gb <= 2) return { memory: 112e6, loads: 2, budget: 1, end: graphicsDefaults.distance }
  if (mobile || !gb) return { memory: 192e6, loads: 3, budget: 1.5, end: graphicsDefaults.distance }
  return { memory: gb >= 8 ? 512e6 : 320e6, loads: 6, budget: 2, end: graphicsDefaults.distance }
}
