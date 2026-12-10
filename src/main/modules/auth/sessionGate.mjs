// Serialize session-file mutations and fence in-flight requests by identity epoch.
// A replacement blocks new reads/refreshes immediately, even while queued.
export function createSessionGate() {
  let tail = Promise.resolve()
  let epoch = 0
  let blocked = false
  const current = () => epoch
  function check(expected) {
    if (expected !== epoch) throw new Error('Sessão substituída ou encerrada.')
  }
  function enqueue(task) {
    const result = tail.then(task)
    tail = result.catch(() => {})
    return result
  }
  function run(expected, task) {
    if (blocked || expected !== epoch) return Promise.reject(new Error('Autenticação em transição ou sessão encerrada.'))
    return enqueue(async () => {
      check(expected)
      if (blocked) throw new Error('Autenticação em transição.')
      const result = await task(() => check(expected))
      check(expected)
      return result
    })
  }
  function replace(task) {
    const expected = ++epoch
    blocked = true
    return enqueue(async () => {
      try {
        check(expected)
        const result = await task(() => check(expected))
        check(expected)
        return result
      } finally {
        if (expected === epoch) blocked = false
      }
    })
  }
  return Object.freeze({ current, check, run, replace })
}
