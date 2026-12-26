import { test } from 'node:test'
import assert from 'node:assert/strict'
import { session } from '../src/session.mjs'

for (const failure of ['launch', 'work', 'close', null]) {
  test('release the server after ' + (failure || 'success'), async () => {
    const order = []
    const stage = (name) => {
      order.push(name)
      if (failure === name) throw new Error(name)
    }
    const result = session(
      { stop: () => stage('stop') },
      async () => {
        stage('launch')
        return { stop: () => stage('close') }
      },
      async () => stage('work')
    )
    if (failure) await assert.rejects(result, new RegExp(failure))
    else await result
    assert.deepEqual(order, failure === 'launch' ? ['launch', 'stop'] : ['launch', 'work', 'close', 'stop'])
  })
}
