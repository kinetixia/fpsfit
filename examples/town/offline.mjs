import { readFile, writeFile } from 'node:fs/promises'
import { join } from 'node:path'

// This demo fits into one document. Large maps should use the HTTP archive instead.
export async function offline(out) {
  const read = (name) => readFile(join(out, name), 'utf8')
  const world = JSON.parse(await read('world/world.json')),
    town = JSON.parse(await read('town.json'))
  const embed = async (file) =>
    'data:application/octet-stream;base64,' + (await readFile(join(out, 'world', file))).toString('base64')
  world.kit = await embed(world.kit)
  for (const tile of world.sectors)
    for (const level of ['near', 'far', 'data']) if (tile[level]) tile[level].file = await embed(tile[level].file)
  const html = await read('index.html'),
    script = await read('scene.js')
  const licenses = await Promise.all(
    [
      '../../LICENSE',
      '../../node_modules/three/LICENSE',
      '../../node_modules/meshoptimizer/LICENSE.md',
      '../../../kimpact/node_modules/@dimforge/rapier3d-compat/LICENSE',
    ].map(read)
  )
  const payload = JSON.stringify({ town, world, licenses }).replaceAll('<', '\\u003c')
  const source = script.replace(/<\/script/gi, '<\\/script')
  await writeFile(
    join(out, 'probna.html'),
    html.replace(
      '<script type="module" src="scene.js"></script>',
      () =>
        '<script type="application/json" id="payload">' +
        payload +
        '</script><script type="module">' +
        source +
        '</script>'
    )
  )
}
