import { writeDents, readDents } from '../../../kimpact/web/crush.js'
import * as T from 'three'
import R from '@dimforge/rapier3d-compat'
import { addCity } from '../../../kimpact/web/map.js'
import { Kimpact } from '../../../kimpact/web/rapier.js'
import { Hatchback } from '../../../kimpact/web/cars.js'
import { Motorcycle } from '../../../kimpact/web/motorcycle.js'
import { CarSound } from '../../../kimpact/web/sound.js'
import { Town, Traffic, Shift, pair, solidTraffic, jobs } from '../../../ruckus/web/index.js'
import { openWorld } from '../../web/three.js'
import { solidWorld } from '../../web/kimpact.js'
import { Pilot } from '../../web/pilot.js'
import { district } from '../../web/district.js'
import { Neighbours, dialogue } from '../../../betternpc/web/index.js'
import { Monitor } from '../../../sentinel/web/patrol.js'
import { loadCity } from '../../../cobblecat/web/city.js'
import { filmLook } from '../../../cobblecat/web/film.js'
import { room } from '../../../cobblecat/web/room.js'
import { actors } from './actors.js'
import { controls } from './controls.js'

const el = (id) => document.getElementById(id)
const status = el('status'),
  params = new URLSearchParams(location.search)
const distance = (a, b) => Math.hypot(a.x - b.x, a.z - b.z)
const fixed = 1 / 60
async function start() {
  const local = JSON.parse(el('payload')?.textContent ?? 'null')
  const [data, voices] = await Promise.all([
    local?.town ?? fetch('town.json').then((r) => r.json()),
    params.has('voices')
      ? fetch('voices/manifest.json')
          .then((r) => r.json())
          .catch(() => [])
      : [],
    R.init(),
  ])
  const mobile = matchMedia('(pointer:coarse)').matches || params.has('lite')
  const scene = new T.Scene(),
    camera = new T.PerspectiveCamera(69, 1, 0.055, 360)
  const renderer = new T.WebGLRenderer({ antialias: false, powerPreference: mobile ? 'low-power' : 'high-performance' })
  const lite = mobile || (navigator.hardwareConcurrency ?? 8) <= 4 || !renderer.extensions.has('EXT_color_buffer_float')
  renderer.setPixelRatio(Math.min(lite ? 1.2 : 1.75, devicePixelRatio))
  document.body.prepend(renderer.domElement)
  let film,
    sound,
    noticeTimer,
    inside,
    peer,
    photo = false,
    mode = 'car',
    wiping = true,
    lastHour = -1
  const note = (text) => {
    el('note').textContent = text
    clearTimeout(noticeTimer)
    noticeTimer = setTimeout(() => (el('note').textContent = ''), 3800)
  }
  function resize() {
    camera.aspect = innerWidth / innerHeight
    camera.updateProjectionMatrix()
    renderer.setSize(innerWidth, innerHeight)
    film?.setSize(innerWidth, innerHeight)
  }
  resize()
  addEventListener('resize', resize)
  const saveKey = 'probna-4'
  let resume
  try {
    if (sessionStorage.getItem(saveKey)) {
      sessionStorage.removeItem(saveKey)
      resume = JSON.parse(localStorage.getItem(saveKey))
    }
  } catch {
    note('Nie można odczytać zapisu')
  }
  const town = new Town({ ...data, hour: 17.2, seed: 34, set: { minutesPerSecond: 0.24, crowd: 0 } })
  const player = town.addPlayer({ x: -30, z: 1.5 })
  const traffic = new Traffic(
    data.roads.map((r) => ({ ...r, speedKph: 26, lights: [{ at: 73 }] })),
    { spacing: 85 }
  )
  const shift = new Shift(town),
    monitor = new Monitor()
  const driver = { x: player.x, z: player.z, vx: 0, vz: 0 }
  const vehicles = [driver, ...traffic.cars]
  const npc = new Neighbours(town, {
    count: 22,
    seed: 34,
    traffic: () => vehicles,
    onLine: dialogue({ manifest: voices, subtitle: (e) => note(e.name + ' · ' + e.text) }),
  })
  const world = await openWorld(local?.world ?? (params.has('packed') ? 'packed' : 'world') + '/world.json', {
    scene,
    camera,
    renderer,
  })
  camera.rotation.order = 'YXZ'
  camera.position.set(player.x, 1.3, player.z)
  camera.rotation.y = -Math.PI / 2
  if (resume) {
    world.restoreProps(resume.props)
    camera.position.set(resume.position.x, resume.position.y + 1.4, resume.position.z)
  }
  const rapier = new R.World({ x: 0, y: -9.81, z: 0 })
  const physics = new Kimpact(R, rapier)
  physics.focus = camera.position
  const link = solidWorld(world, physics, { each: Infinity, addCity })
  const suburbs = district(scene, physics)
  const lanes = solidTraffic(traffic, physics)
  if (lite) {
    scene.background = new T.Color(0x546579)
    scene.fog = new T.Fog(0x546579, 38, 172)
    scene.add(new T.HemisphereLight(0xb9d7ff, 0xa18b84, 0.95))
  }
  const city = await loadCity(world, {
    scene,
    camera,
    renderer,
    hour: town.hour,
    day: 355,
    land: false,
    weather: { cloud: 0.94, wet: 0.96, rain: 0.45 },
    sky: !lite,
    shadow: lite ? 0 : 1024,
    mirror: !lite,
    reflect: 0.32,
    lamps: lite ? 3 : 8,
  })
  if (!(await world.settle())) throw Error('Nie udało się wczytać ulicy')
  world.weather = city.weather
  const car = physics.addCar(Hatchback, { position: { x: player.x, y: 0, z: player.z }, angle: -Math.PI / 2 })
  const bike = new Motorcycle(),
    drawActors = actors(scene, car, traffic, npc, mobile, physics)
  physics.ears.add((name, e) => {
    if (name === 'crash') {
      sound?.hit(e.crush > 0.24 ? 'Glass' : 'Metal', Math.min(1, e.crush * 2), 0.6, e.crush > 0.24)
      town.tell('collision', { x: player.x, z: player.z, who: player.id })
    } else if (name === 'topple') {
      sound?.hit('Metal', 0.7, 1, true)
      town.crime(player, { kind: 'damage', level: 1 })
    }
  })
  const beam = new T.SpotLight(0xffecc9, 185, 59, 0.55, 0.72, 1.4)
  scene.add(beam, beam.target)
  film = filmLook({ renderer, camera, scene, lite, samples: 0, glow: 0.26, grain: 0.012, motion: lite ? 0 : 0.35 })
  const pilot = new Pilot({
    renderer,
    world,
    goal: 60,
    pixels: (r) => {
      renderer.setPixelRatio(r)
      film.setSize(innerWidth, innerHeight)
    },
  })
  function save() {
    const pos = car.body.translation(),
      rot = car.body.rotation()
    try {
      localStorage.setItem(
        saveKey,
        JSON.stringify({
          props: world.saveProps(),
          dents: writeDents(car.state.crush),
          town: town.save(),
          npc: npc.save(),
          traffic: traffic.save(),
          shift: shift.save(),
          mode,
          bike,
          position: { x: pos.x, y: pos.y - car.spec.comHeight, z: pos.z },
          angle: new T.Euler().setFromQuaternion(new T.Quaternion().copy(rot), 'YXZ').y,
        })
      )
      note('Zapisano zmianę')
    } catch {
      note('Brak miejsca na zapis')
    }
  }
  function load() {
    try {
      if (!localStorage.getItem(saveKey)) return note('Brak zapisu')
      sessionStorage.setItem(saveKey, '1')
      location.reload()
    } catch {
      note('Nie można wczytać zapisu')
    }
  }
  if (resume) {
    const s = resume
    town.load(s.town)
    npc.load(s.npc)
    traffic.load(s.traffic)
    vehicles.splice(1, vehicles.length - 1, ...traffic.cars)
    shift.load(s.shift)
    Object.assign(
      player,
      town.players.find((p) => p.id === player.id)
    )
    town.players[town.players.findIndex((p) => p.id === player.id)] = player
    physics.place(car, s.position, s.angle)
    readDents(car.state.crush, s.dents)
    mode = s.mode
    Object.assign(bike, s.bike)
    camera.position.set(player.x, 1.65, player.z)
    camera.rotation.set(0, player.a, 0)
    note('Wczytano zmianę')
  }
  const spawn = () => {
    physics.place(car, { x: -30, y: 0.05, z: 1.5 }, -Math.PI / 2)
    mode = 'car'
  }

  function contract() {
    if (shift.active) return note('Najpierw ukończ bieżące zlecenie')
    const stops = town.places.filter((p) => !p.squares && Math.abs(p.z) < 12).sort((a, b) => a.x - b.x)
    const jobIndex = shift.done % Math.floor(stops.length / 2)
    const a = stops[jobIndex % stops.length],
      b = stops[stops.length - 1 - (jobIndex % stops.length)]

    const names = Object.keys(jobs),
      kind = names[shift.done % names.length]
    const path = jobs[kind].length === 2 ? [a.id, b.id] : [a.id, stops[Math.floor(stops.length / 2)].id, b.id]
    if (!shift.begin(kind, player, path)) note('Za daleko od trasy. Wróć na Próbną')
  }
  const input = controls((code) => {
    if (el('invite').open) return
    if (code === 'KeyP') {
      photo = !photo
      document.body.classList.toggle('photo', photo)
      return
    }
    if (code === 'KeyM') {
      el('map').hidden = !el('map').hidden
      return
    }
    if (photo) return
    if (code === 'KeyE' && inside) {
      camera.position.copy(inside.out)
      camera.rotation.y = player.a
      inside.dispose()
      inside = null
      return
    }
    if (inside) return
    if (code === 'KeyC') save()
    if (code === 'KeyL') load()
    if (code === 'KeyN') el('invite').showModal()
    if (code === 'KeyR') spawn()
    if (code === 'KeyJ') contract()
    if (code === 'KeyH' && mode === 'walk') npc.talk(player, true)
    if (code === 'KeyV') wiping = !wiping
    if (code === 'KeyB') {
      if (mode === 'walk') {
        Object.assign(bike, { x: player.x, z: player.z, angle: player.a, speed: 0 })
        mode = 'bike'
      } else if (mode === 'bike' && bike.speed < 1) mode = 'walk'
      else note('Zatrzymaj się i wysiądź, żeby wsiąść na motocykl')
    }
    if (code === 'KeyF') {
      if (mode === 'car' && player.speed < 1) {
        const p = car.body.translation(),
          a = camera.rotation.y
        camera.position.set(p.x + 1.85 * Math.cos(a), 1.65, p.z - 1.85 * Math.sin(a))
        mode = 'walk'
      } else if (mode === 'walk' && distance(player, car.body.translation()) < 4) mode = 'car'
      else note('Zatrzymaj auto lub podejdź do niego')
    }
    if (code === 'KeyE' && mode === 'walk') {
      if (shift.act(player)) {
        note(shift.active ? 'Etap ukończony' : 'Zlecenie ukończone · wypłata na koncie')
        return
      }
      if (npc.talk(player)) return
      const shop = town.places.find((p) => !p.squares && distance(p, player) < 3)
      if (shop) {
        inside = room(shop)
        inside.out = camera.position.clone()
        camera.position.copy(inside.start)
        camera.rotation.y = 0
        note('E · wyjście')
        return
      }
      const offer = town.offers(player).find((o) => o.ready)
      if (offer) town.begin(player, offer)
      else note('Podejdź bliżej osoby lub wejścia')
    }
  })
  for (const name of ['keydown', 'pointerdown'])
    addEventListener(
      name,
      () => {
        if (!sound && globalThis.AudioContext) sound = new CarSound()
        sound?.context.resume()
      },
      { once: true }
    )
  const text = el('code')
  for (const id of ['create', 'join', 'tabs'])
    el(id).onclick = async () => {
      try {
        if (!peer || id !== 'join') {
          peer?.close()
          peer = pair()
        }
        text.value = id === 'tabs' ? peer.tabs() : id === 'create' ? await peer.offer() : await peer.accept(text.value)
        if (text.value) text.select()
        else el('invite').close()
      } catch {
        note('Nieprawidłowy kod połączenia')
        el('invite').close()
      }
    }
  el('leave').onclick = () => {
    peer?.close()
    peer = null
    el('invite').close()
  }
  function walk(p) {
    if (inside) {
      p.y = inside.height(p.x, p.z)
      return inside.canMove(p.x, p.z) && Math.abs(p.y + 1.65 - camera.position.y) < 0.22
    }
    const pass = suburbs.pass(p.x, p.z)
    if (pass != null) {
      p.y = 0
      return pass
    }
    const floor = world.groundAt(p.x, p.z)
    if (!floor || !world.ready(p.x, p.z)) return false
    p.y = floor.y
    world.pushOut(p)
    return true
  }
  const pose = new T.Quaternion(),
    seat = new T.Vector3(),
    forward = new T.Vector3()
  function tick(cmd) {
    const driving = mode === 'car'
    Object.assign(car.input, driving ? cmd : { throttle: 0, brake: 0, steer: 0, handbrake: 1 }, { lights: true })
    lanes.step(player)
    physics.step(fixed)
    rapier.step()
    if (driving) {
      const p = car.body.translation(),
        v = car.body.linvel()
      pose.copy(car.body.rotation())
      camera.position.copy(p).add(seat.set(-0.31, 0.72, -0.12).applyQuaternion(pose))
      camera.quaternion.copy(pose)
      camera.rotateX(-0.055)
      player.speed = Math.hypot(v.x, v.z)
      if (p.y < -4) spawn()
    } else if (mode === 'bike') {
      bike.step(fixed, cmd, walk)
      camera.position.set(bike.x, (world.groundAt(bike.x, bike.z)?.y ?? 0) + 1.55, bike.z)
      camera.rotation.set(-0.06, bike.angle, -bike.lean * 0.6)
      player.speed = bike.speed
    } else {
      camera.rotation.set(-0.06, camera.rotation.y - cmd.steer * fixed * 2, 0)
      const d = (cmd.throttle - cmd.brake) * fixed * 4.2
      const p = {
        x: camera.position.x - Math.sin(camera.rotation.y) * d,
        y: 0,
        z: camera.position.z - Math.cos(camera.rotation.y) * d,
      }
      if (walk(p)) camera.position.set(p.x, p.y + 1.65, p.z)
      player.speed = Math.abs(d) / fixed
    }
    if (!inside) {
      player.x = camera.position.x
      player.z = camera.position.z
      player.a = camera.rotation.y
    }
    player.phase = (player.phase ?? 0) + player.speed * fixed
    town.step(fixed)
    traffic.step(fixed, [player, ...npc.people])
    const at = car.body.translation(),
      v = car.body.linvel()
    driver.x = at.x
    driver.z = at.z
    driver.vx = v.x
    driver.vz = v.z
    npc.update(fixed, player)
  }
  let last = performance.now(),
    rest = 0,
    hud = 0
  const map = el('map').getContext('2d')
  function display() {
    const target = shift.target()
    status.textContent = inside
      ? 'Wnętrze · E wyjdź'
      : target
        ? target.label + ' · ' + Math.round(distance(player, target)) + ' m'
        : 'J · Przyjmij zlecenie'
    if (peer) status.textContent += peer.transport ? ' · 2 graczy' : ' · Czekam na gracza'
    el('arrow').hidden = !target
    if (target)
      el('arrow').style.transform =
        'rotate(' + (player.a - Math.atan2(player.x - target.x, player.z - target.z)) + 'rad)'
    el('cash').textContent = player.money + ' zł'
    el('time').textContent = [Math.floor(town.hour), Math.floor((town.hour % 1) * 60)]
      .map((n) => String(n).padStart(2, '0'))
      .join(':')
    document.body.dataset.mode = mode
    el('speed').textContent = Math.round(player.speed * 3.6)
    el('needle').style.transform = 'rotate(' + (-120 + Math.min(240, player.speed * 6)) + 'deg)'
    if (!map.canvas.hidden) {
      map.fillStyle = '#10212a'
      map.fillRect(0, 0, 320, 320)
      map.lineWidth = 12
      map.strokeStyle = '#596869'
      for (const road of data.roads) {
        map.beginPath()
        for (const [x, , z] of road.line) map.lineTo(160 + x * 2, 160 + z * 2)
        map.stroke()
      }
      const dot = (p, c, r) => {
        map.beginPath()
        map.fillStyle = c
        map.arc(160 + p.x * 2, 160 + p.z * 2, r, 0, Math.PI * 2)
        map.fill()
      }
      town.places.filter((p) => !p.squares).forEach((p) => dot(p, '#c7c3ae', 2))
      if (target) dot(target, '#ff9944', 7)
      dot(car.body.translation(), '#70acc7', 5)
      dot(player, 'white', 4)
    }
  }
  lastHour = town.hour
  if (!resume) contract()
  globalThis.townReport = () => ({ world: world.facts(), ...monitor.report() })
  globalThis.townReady = true
  renderer.setAnimationLoop((now) => {
    const elapsed = Math.max(0, (now - last) / 1000),
      dt = Math.min(0.1, elapsed)
    last = now
    const cmd = input.read()
    suburbs.update(player)
    if (!photo && !el('invite').open) {
      rest += dt
      while (rest >= fixed) {
        tick(cmd)
        rest -= fixed
      }
    } else if (photo) camera.rotation.y -= cmd.steer * dt
    sound?.update({ ...car.state, alive: !photo && mode === 'car' && car.state.alive }, player.speed)
    if (!inside) {
      world.update(dt)
      link.update(camera)
      beam.visible = mode !== 'walk'
      camera.getWorldDirection(forward)
      beam.position.copy(camera.position).addScaledVector(forward, 1.85)
      beam.position.y -= 0.53
      beam.target.position.copy(camera.position).addScaledVector(forward, 18)
      beam.target.position.y -= 0.38
      drawActors(dt, camera, mode === 'car', town.time, peer?.guests() ?? [])
      film.drops = mode === 'car' ? 0.73 : 0
      film.wipe = mode === 'car' && wiping ? 0.44 : 0
      film.damage = mode === 'car' ? Math.min(1, Math.max(0, car.state.crush.worst - 0.1) * 2) : 0
      if (Math.abs(town.hour - lastHour) > 0.08) {
        lastHour = town.hour
        city.setHour(lastHour)
      }
      city.update(dt)
      monitor.sample(elapsed, camera.position, {
        floor: world.groundAt(player.x, player.z)?.y,
        moving: !!cmd.throttle && !photo,
        keys: input.keys,
        bytes: performance.memory?.usedJSHeapSize,
      })
    }
    if ((hud -= dt) <= 0) {
      display()
      peer?.send(player)
      hud = 0.1
    }
    pilot.draw(() => (inside ? renderer.render(inside.scene, camera) : film.render(photo ? 0 : dt)))
  })
}
start().catch((e) => {
  status.textContent = e.message
  console.error(e)
})
