import { fragments } from '../../../kimpact/web/debris.js'
import * as T from 'three'
import { Look, PersonView } from '../../../kimpact/web/three.js'
import { place, stride } from '../../../kimpact/web/person.js'
import { newCar } from '../../../kimpact/web/car.js'

export function actors(scene, car, traffic, people, mobile, physics) {
  const look = new Look(T, { detail: mobile ? 0.36 : 0.6 }),
    auto = look.car(car.spec, { color: '#5a767c' })
  scene.add(auto.group)
  const debris = physics && fragments(physics, scene, auto, car)
  const colors = ['#864e39', '#b79c72', '#4c6568', '#736275']
  const walkers = [],
    fleet = traffic.cars.map((c, i) => {
      const view = look.car(car.spec, { color: colors[i % 4], detail: 0.36 })
      scene.add(view.group)
      return { view, state: newCar(car.spec) }
    })
  const frustum = new T.Frustum(),
    matrix = new T.Matrix4(),
    s = new T.Sphere(),
    axis = new T.Vector3(0, 1, 0),
    q = new T.Quaternion()
  function visible(p, y, r) {
    s.center.set(p.x, y, p.z)
    s.radius = r
    return frustum.intersectsSphere(s)
  }
  return (dt, camera, driving, time, others) => {
    frustum.setFromProjectionMatrix(matrix.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse))
    debris?.update()
    auto.group.visible = !driving
    if (!driving) auto.update(car)
    traffic.cars.forEach((c, i) => {
      const { view, state } = fleet[i],
        y = c.y + car.spec.comHeight
      view.group.visible = visible(c, y, 3)
      if (!view.group.visible) return
      view.from(camera.position.distanceTo(s.center))
      for (const w of state.wheels) w.turn += (dt * c.speed) / 0.31
      view.update(state, { x: c.x, y, z: c.z }, q.setFromAxisAngle(axis, c.angle), {
        lights: true,
        brake: c.speed < 0.5 ? 1 : 0,
      })
    })
    let index = 0
    const draw = (p) => {
      const y = p.y ?? 0.12
      if (!visible(p, y + 0.9, 1.3)) return
      const d = camera.position.distanceTo(s.center)
      if (d > 60 || index >= (mobile ? 9 : 22)) return
      if (!walkers[index]) {
        const v = new PersonView(look, { detail: 0.46, seed: 1, top: colors[index % 4] })
        walkers.push(v)
        scene.add(v.group)
      }
      const view = walkers[index++]
      view.group.visible = true
      view.from(d)
      view.set(place(stride({ speed: p.speed, phase: p.phase, time }), { x: p.x, y, z: p.z }, p.angle, 1.76))
    }
    others.forEach(draw)
    people.people.forEach(draw)
    for (; index < walkers.length; index++) walkers[index].group.visible = false
  }
}
