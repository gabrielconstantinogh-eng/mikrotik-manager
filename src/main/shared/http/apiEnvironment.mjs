export function selectApiEnvironment(value, packaged = false) {
  if (value === undefined || value === '' || value === 'production') {
    return { name: 'production', baseUrl: 'https://162.35.42.197' }
  }
  if (value === 'lab' && !packaged) {
    return { name: 'lab', baseUrl: 'http://127.0.0.1:13001' }
  }
  throw new Error('Ambiente MKM inválido ou não permitido nesta distribuição.')
}
