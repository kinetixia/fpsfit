import { readFile, mkdir, open, rename, rm, writeFile } from 'node:fs/promises'
import { dirname, join, relative, resolve, isAbsolute } from 'node:path'
import { gzipSync } from 'node:zlib'
import { createHash, randomUUID } from 'node:crypto'

// Independent gzip members allow HTTP range reads without inflating the entire map.
export async function pack(file, out) {
  const root = dirname(resolve(file))
  const world = JSON.parse(await readFile(file, 'utf8'))
  if (world.format !== 'sectors' || world.version !== 1 || world.archive || resolve(out) === root)
    throw Error('Use an unpacked world.json and a separate output directory')
  const entries = [world.kit, world.info?.places]
  for (const tile of world.sectors) for (const key of ['near', 'far', 'data']) entries.push(tile[key]?.file)
  for (const layer of world.wide ?? []) for (const tile of layer.sectors) entries.push(tile.file)
  await mkdir(out, { recursive: true })
  const temp = join(out, '.' + randomUUID()),
    hash = createHash('sha256'),
    index = Object.create(null)
  let bytes = 0,
    raw = 0
  try {
    const handle = await open(temp, 'wx')
    try {
      for (const name of new Set(entries.filter(Boolean))) {
        const path = resolve(root, name),
          local = relative(root, path)
        if (isAbsolute(local) || local.startsWith('..')) throw Error('Expected a local map file')
        const input = await readFile(path),
          chunk = gzipSync(input, { level: 6 })
        await handle.writeFile(chunk)
        hash.update(chunk)
        index[name] = [bytes, chunk.length, input.length]
        bytes += chunk.length
        raw += input.length
      }
    } finally {
      await handle.close()
    }
    const name = hash.digest('hex').slice(0, 24) + '.pack'
    await rename(temp, join(out, name))
    world.archive = { file: name, bytes, index }
    await writeFile(temp, JSON.stringify(world), { flag: 'wx' })
    await rename(temp, join(out, 'world.json'))
    return { raw, bytes, count: Object.keys(index).length }
  } finally {
    await rm(temp, { force: true })
  }
}
