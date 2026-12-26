import { offline } from './offline.mjs'
// Run from the ferret checkout with the other projects beside it.
import { build } from 'esbuild'
import { copyFile, mkdir, writeFile, readFile } from 'node:fs/promises'
import { fileURLToPath } from 'node:url'
import { join } from 'node:path'
import { pack } from '../../src/pack.mjs'
import { map, rect, at, point } from '../../../cobblecat/test/street.mjs'
import { town } from '../../../cobblecat/src/town.mjs'
import { openTown } from '../../../ruckus/src/town.mjs'
import { Town } from '../../../ruckus/web/town.js'

const here = fileURLToPath(new URL('.', import.meta.url))
const out = join(here, '../../.ferret/town')
await mkdir(out, { recursive: true })
const street = map()
// Rounded outer lane keeps the bus and local traffic on a continuous circuit.
const loop = [
  [-45, 0],
  [0, 0],
  [45, 0],
  [52, -2],
  [55, -8],
  [55, -44],
  [52, -50],
  [45, -53],
  [-45, -53],
  [-52, -50],
  [-55, -44],
  [-55, -8],
  [-52, -2],
  [-45, 0],
]
street.segment[0].geometry.coordinates = loop.map(([x, y]) => at(x, y))
for (const x of [-43, -22, -1, 20]) {
  street.building.push(rect('south' + x, x, -22, 20, 14, { num_floors: 3 + (Math.abs(x) % 3) }))
  if (x === -43 || x === 20) street.building.push(rect('north' + x, x, 8, 19, 14, { num_floors: 4 }))
  street.infrastructure.push(point(x, -5, { id: 'light' + x, class: 'street_lamp' }))
}
street.place.push(point(23, -9, { id: 'bar', basic_category: 'restaurant', confidence: 1 }))
if (!process.argv.includes('--code-only')) {
  await town(street, join(out, 'world'), {
    name: 'Próbna',
    cards: {},
    roofs: {},
    lang: 'pl',
    cars: 0,
    prefer: 'Próbna',
    threads: 1,
  })
  const place = await openTown({ root: out, dir: out, places: 'world/places.json' })
  const data = new Town(place).file('Próbna')
  data.roads = JSON.parse(await readFile(join(out, 'world/places.json'), 'utf8')).roads
  console.log('Archive', await pack(join(out, 'world/world.json'), join(out, 'packed')))
  await writeFile(join(out, 'town.json'), JSON.stringify(data))
}
await build({
  entryPoints: [join(here, 'scene.js')],
  outfile: join(out, 'scene.js'),
  bundle: true,
  minify: true,
  plugins: [
    {
      name: 'shared-three',
      setup(b) {
        b.onResolve({ filter: /^three(\/|$)/ }, (a) =>
          a.pluginData?.shared
            ? undefined
            : b.resolve(a.path, { kind: a.kind, resolveDir: here, pluginData: { shared: true } })
        )
      },
    },
  ],
  format: 'esm',
  target: 'es2022',
  nodePaths: [join(here, '../../../kimpact/node_modules')],
})
for (const name of ['index.html', 'start.mjs', 'route.json']) await copyFile(join(here, name), join(out, name))
await copyFile(join(here, '../../src/server.mjs'), join(out, 'server.mjs'))
await offline(out)
console.log('Built', out)
