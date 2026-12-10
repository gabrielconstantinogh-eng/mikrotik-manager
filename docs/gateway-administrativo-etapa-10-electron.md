# Etapa 10.3 — Túnel local WinBox (Electron)

## Estado de partida

API, branch feature/administrative-gateway, commit 63ca9b0:
51 testes aprovados, nenhum erro, um opt-in de kernel ignorado,
npm ci com 103 pacotes e npm audit sem vulnerabilidades reportadas.
O aviso de script de instalação do argon2 permanece. A homologação
do endpoint WebSocket usou Fastify real e broker simulado; TLS/Nginx
e implantação efetiva continuam pendentes.

## Incremento desktop

Nova branch feature/administrative-gateway a partir da main do desktop.
ws 8.23.0 fixado no package.json e lockfile, com metadados da API
já homologada. gatewayTunnel.mjs cria um listener TCP exclusivo em
127.0.0.1 com porta efêmera e aceita um único cliente. Fecha o
listener ao primeiro accept. Não solicita ticket antes do accept.
O listener expira em 30 s; estabelecimento limitado a 60 s,
handshake WebSocket 15 s, duração local máxima 8 h. A API mantém
seus próprios limites de autorização, idle e duração.

URL derivada exclusivamente do API_ENVIRONMENT selecionado pelo
processo principal: WSS em produção; WS somente no loopback
127.0.0.1:13001 do perfil de desenvolvimento lab, cujo acesso depende
do túnel SSH previamente configurado. Sem redirects, sem relaxar TLS,
sem fallback de ambiente. Authorization e X-MKM-Gateway-Ticket em
headers; nunca em URL, renderer, linha de comando ou logs. Aguardar
READY antes de transmitir; mensagens binárias limitadas a 64 KiB,
buffers de 256 KiB, backpressure e ping/pong. Sem retry automático
do ticket. Cancelamento fecha listener e sockets.

gatewayTunnelService.js prepara o adaptador ao cliente HTTP
autenticado (POST /gateway/tickets, protocolo winbox fixo, ID
canônico) e ao token do authSessionService; mantém até 16 túneis
ou preparações simultâneas. Logout e before-quit cancelam todos.
Ainda não há IPC para abrir túnel, spawn WinBox gerenciado, tela
alterada, ou manipulação de credencial RouterOS. Nenhum acesso legado
foi alterado. O cancelamento impede conexão posterior, mas a chamada
HTTP existente não é abortável pelo adaptador; um ticket emitido
durante cancelamento pode expirar sem uso. O bind loopback não
autentica o processo local que primeiro conecta: outro processo
local pode competir pela porta. A integração nativa deverá tratar
esse risco e o encerramento do processo/janela.

## Homologação

Em worktree novo, instalar dependências para teste sem scripts nativos
(npm ci --ignore-scripts), executar node --test tests/gateway/*.test.mjs.
Sete testes novos com TCP loopback e WebSocket reais, servidor remoto
simulado. Não precisam de Electron iniciado, VPS ou MikroTik.
A factory de teste redireciona a conexão para o servidor local de
fixture; não testa TLS efetivo. A integração do adaptador e hooks
de logout/before-quit ainda requer teste com Electron real.
Não executar build de distribuição. Para iniciar Electron em um
worktree novo, será necessária instalação normal com scripts nativos.

Próximo: túnel integrado com API/broker em lab, autenticação RouterOS
para WinBox gerenciado, autorização IPC e integração de interface.

## Homologação do túnel local

Linux Mint, worktree separado, commit ea539ff: 7 testes aprovados,
zero falhas, nenhum ignorado, git diff --check sem saída. Instalação
npm ci --ignore-scripts concluída. npm reportou 13 vulnerabilidades
(11 moderadas, 1 alta, 1 crítica). Comparação semântica dos lockfiles
main e feature mostra apenas a inclusão de ws 8.23.0 e da dependência
direta no pacote raiz; nenhuma dependência preexistente teve a versão
alterada. Isso não identifica as origens dos alertas. Pendentes
npm audit e npm audit --omit=dev com detalhes; não usar audit fix --force.
Distribuição e promoção bloqueadas até revisar as vulnerabilidades.
