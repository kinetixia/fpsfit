import { serve } from './server.mjs'
import { fileURLToPath } from 'node:url'

const local = await serve(fileURLToPath(new URL('.', import.meta.url)))
console.log(local.url + '?packed')
process.on('SIGINT', local.stop)
