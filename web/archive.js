// Download and inflate one member at a time. This function can run in a worker.
export async function member(url, span, signal) {
  const [offset, length, raw] = span,
    end = offset + length - 1
  if (![offset, length, raw].every(Number.isSafeInteger) || offset < 0 || length <= 0 || raw <= 0)
    throw Error('Invalid map range')
  const key = url + '?range=' + offset + '-' + end
  const cache = await globalThis.caches?.open('ferret-sectors-v1').catch(() => null)
  const hit = await cache?.match(key).catch(() => null)
  let compressed
  if (hit) compressed = await hit.arrayBuffer()
  else {
    const r = await fetch(url, { headers: { Range: 'bytes=' + offset + '-' + end }, signal })
    if (r.status !== 206 || !r.headers.get('Content-Range')?.startsWith('bytes ' + offset + '-' + end + '/')) {
      await r.body?.cancel()
      throw Error('Map archive needs HTTP byte ranges and exposed Content-Range')
    }
    compressed = await r.arrayBuffer()
  }
  if (compressed.byteLength !== length) throw Error('Incomplete range')
  try {
    const stream = new Response(compressed).body.pipeThrough(new DecompressionStream('gzip'), { signal })
    const data = await new Response(stream).arrayBuffer()
    if (data.byteLength !== raw) throw Error('Incomplete map member')
    if (!hit && cache) {
      // Check occasionally rather than enumerating the disk cache every frame.
      cache
        .put(key, new Response(compressed))
        .then(async () => {
          if ((member.writes = (member.writes ?? 0) + 1) % 32 !== 1) return
          const keys = await cache.keys()
          if (keys.length > 256) await Promise.all(keys.slice(0, -224).map((k) => cache.delete(k)))
        })
        .catch(() => {})
    }
    return data
  } catch (e) {
    if (hit && !signal?.aborted) await cache.delete(key).catch(() => {})
    throw e
  }
}

function background(read) {
  const requests = new Map()
  self.onmessage = async ({ data: { id, url, span, cancel } }) => {
    if (cancel) {
      requests.get(id)?.abort()
      return
    }
    const controller = new AbortController()
    requests.set(id, controller)
    try {
      const data = await read(url, span, controller.signal)
      self.postMessage({ id, data }, [data])
    } catch (e) {
      self.postMessage({ id, error: e.message })
    } finally {
      requests.delete(id)
    }
  }
}
export function archiveReader(archive, base) {
  const url = new URL(base + archive.file, globalThis.location?.href).href
  const pending = new Map()
  let worker,
    serial = 0
  function stop() {
    worker?.terminate()
    worker = null
    for (const job of pending.values()) job.finish(null, 'Map worker stopped')
    pending.clear()
  }
  if (typeof Worker === 'function') {
    const blob = URL.createObjectURL(
      new Blob(['(' + background.toString() + ')(' + member.toString() + ')'], { type: 'text/javascript' })
    )
    try {
      worker = new Worker(blob)
      worker.onmessage = ({ data }) => pending.get(data.id)?.finish(data.data, data.error)
      worker.onerror = stop
    } catch {
    } finally {
      URL.revokeObjectURL(blob)
    }
  }
  return {
    stop,
    async get(name, signal = new AbortController().signal) {
      signal.throwIfAborted()
      const span = archive.index[name]
      if (!span) throw Error('Missing archived file ' + name)
      if (!worker) return new Response(await member(url, span, signal))
      const id = ++serial
      return new Promise((resolve, reject) => {
        const cancel = () => {
          worker?.postMessage({ id, cancel: true })
          pending.delete(id)
          reject(signal.reason)
        }
        signal.addEventListener('abort', cancel, { once: true })
        pending.set(id, {
          finish(data, error) {
            signal.removeEventListener('abort', cancel)
            pending.delete(id)
            if (error) reject(Error(error))
            else resolve(new Response(data))
          },
        })
        worker.postMessage({ id, url, span })
      })
    },
  }
}
