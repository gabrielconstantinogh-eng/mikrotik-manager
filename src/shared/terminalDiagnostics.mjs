export const DIAGNOSTICS = Object.freeze([
  Object.freeze({ id: 'ping', label: 'Ping', target: true }),
  Object.freeze({ id: 'trace', label: 'Traceroute', target: true }),
  Object.freeze({ id: 'dns', label: 'DNS', target: true }),
  Object.freeze({ id: 'tcp', label: 'Porta TCP', target: true, port: true }),
  Object.freeze({ id: 'interfaces', label: 'Interfaces', target: false }),
  Object.freeze({ id: 'routes', label: 'Rotas', target: false }),
  Object.freeze({ id: 'wireguard', label: 'WireGuard', target: false })
])
