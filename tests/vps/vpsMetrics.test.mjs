import test from 'node:test'
import assert from 'node:assert/strict'
import { appendSample, interfaceRates, percent, serviceLabel, validSnapshot, formatBytes } from '../../src/renderer/src/features/vps/utils/vpsMetrics.mjs'

function sample(time, rx = '9007199254740993', tx = '100') {
  return {
    sampledAt: new Date(time).toISOString(), uptimeSeconds: 3600,
    cpu: { usagePercent: 25 }, memory: { usedBytes: 20, totalBytes: 100 },
    network: [{ name: 'wg0', receivedBytes: rx, transmittedBytes: tx }], services: {}
  }
}

test('calcula taxas subtraindo contadores de 64 bits antes da conversão', () => {
  const first = sample(10000)
  const second = sample(15000, '9007199254741993', '100')
  assert.deepEqual(interfaceRates(first, second).wg0, { rx: 1600, tx: 0 })
})
test('descarta resets, amostras iguais e intervalos longos', () => {
  const first = sample(10000)
  assert.deepEqual(interfaceRates(first, sample(15000, '1', '0')).wg0, { rx: null, tx: null })
  assert.deepEqual(interfaceRates(first, first).wg0, { rx: null, tx: null })
  assert.deepEqual(interfaceRates(first, sample(50001)).wg0, { rx: null, tx: null })
})
test('primeira amostra e interfaces novas não produzem taxa fictícia', () => {
  assert.deepEqual(interfaceRates(null, sample(10000)).wg0, { rx: null, tx: null })
  assert.deepEqual(interfaceRates({ ...sample(10000), network: [] }, sample(15000)).wg0, { rx: null, tx: null })
})
test('histórico ignora cache repetido e limita quantidade de pontos', () => {
  let history = []
  for (let i = 1; i <= 130; i++) history = appendSample(history, null, sample(i * 5000))
  assert.equal(history.length, 120)
  assert.equal(appendSample(history, null, sample(130 * 5000)), history)
  assert.equal(appendSample(history, null, sample(129 * 5000)), history)
})
test('histórico inclui lacuna após intervalo longo', () => {
  const first = sample(10000)
  const next = sample(50000)
  const history = appendSample(appendSample([], null, first), first, next)
  assert.equal(history.length, 3)
  assert.equal(history[1].cpu, null)
  assert.equal(history[2].network.wg0.rx, null)
})
test('preserva zero e distingue métricas ausentes', () => {
  assert.equal(percent(0, 100), 0)
  assert.equal(percent(null, 100), null)
  assert.equal(percent(10, 0), null)
  assert.equal(formatBytes(null), '—')
  assert.equal(validSnapshot(sample(10000)), true)
  assert.equal(validSnapshot({}), false)
})
test('interpreta estados normais e desconhecidos sem afirmar disponibilidade', () => {
  assert.equal(serviceLabel({ state: 'active', subState: 'exited' }).label, 'Ativo')
  assert.equal(serviceLabel({ state: 'active', subState: 'waiting' }).label, 'Agendado')
  assert.equal(serviceLabel({ state: 'unknown' }).label, 'Desconhecido')
  assert.equal(serviceLabel({ state: 'failed' }).tone, 'red')
})
