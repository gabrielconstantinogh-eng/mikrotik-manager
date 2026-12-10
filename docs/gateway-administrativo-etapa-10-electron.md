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

## Auditoria e preparação do WinBox nativo

Linux Mint, commit 40cd6e5: npm audit confirmou 13 alertas (11
moderados, 1 alto, 1 crítico). npm audit --omit=dev reportou zero
vulnerabilidades. Os alertas estão na árvore de desenvolvimento:
cross-spawn, tar, glob/minimatch e dependentes do electron-builder.
Isso reduz a exposição reportada do runtime, mas não elimina risco
na instalação, empacotamento e cadeia de build. Corrigir cross-spawn
e tar com atualização compatível e revisar a cadeia electron-builder
separadamente antes de distribuir. Não aplicar downgrade sugerido
por npm audit fix --force. Nenhuma dependência modificada nesta rodada.

API no commit b22cead: os nove marcadores do laboratório integrado
passaram, inclusive GATEWAY_RUNTIME_WSS_NGINX_OK e GATEWAY_RUNTIME_LAB_OK.
TLS, Nginx e rotas reais até broker/peer WireGuard comprovados no
laboratório; ainda não é uma implantação nem teste Electron de ponta
a ponta.

managedWinboxLaunch.mjs prepara abertura nativa apenas no ambiente
lab exato, sem IPC. Valida ID canônico, executável, destino loopback
e ciclo de vida do túnel. Passa somente 127.0.0.1:porta ao WinBox;
não envia senha, usuário, token ou chave em argv. Spawn sem shell
ou detach. Fechamento do processo solicita fechamento do túnel,
encerramento do túnel solicita SIGTERM ao processo, cancelamento
durante preparação não abre WinBox. Cinco testes com child process
e túnel simulados; suite esperada 12 aprovados. A confirmação de
spawn não é confirmação de login RouterOS nem de fechamento físico
do processo. O comportamento do WinBox 4.5 com apenas o endereço,
eventual reutilização de instância, conexão adicional/reconexão,
cache de credenciais e encerramento por SIGTERM devem ser verificados
em hardware. Listener de um cliente não autentica o processo local;
risco de corrida permanece. Não habilitar no produto com esse
risco não tratado.

Escolha provisória de homologação: login manual na UI nativa
com conta administrativa de teste separada da manutenção, criada
sob acesso local autorizado e limitada ao hub. Não alterar o usuário
mkm-maintenance nem reativar /equipments/:id/credentials para gerenciados.
Não alterar firewall/serviços RouterOS nesta entrega. Para o produto,
continua pendente decidir/implementar credenciais humanas individuais
e temporárias, entrega segura sem argv, revogação e auditoria.
A automação de senha do legado permanece como estava.
Nenhuma tela ou handler WinBox alterado.

## Homologação do launcher e integração experimental IPC

Linux Mint, commit baf8d36: 12 testes aprovados, zero falhas, nenhum
ignorado. git diff --check sem saída. Os cinco testes do launcher
usam processo simulado, não validam login ou argumentos do WinBox real.

Integração experimental no processo principal: managedWinboxAccess.mjs
autoriza somente a janela registrada, frame principal e URL conhecida
(ignora hash de navegação interna), com autorização obtida após
login/restore e invalidada por navegação principal, perda do renderer,
destruição da janela, logout ou before-quit. Epoch impede reativação
por retorno de autenticação antigo. Uma sessão/preparação por janela.
O handler winbox:open no lab só aceita equipamento '3' (LAB-FINAL);
não permite host, porta, credencial ou comando arbitrários. Exige
MKM_API_ENV=lab, MKM_GATEWAY_NATIVE_LAB=1 e app não empacotado.
Produção segue o caminho legado anterior. O opt-in não habilita
o backend, nem prova a associação do ID 3 à reserva 4; essa associação
deve ser confirmada no banco de laboratório antes de habilitar.
Ainda não altera a interface: uso experimental posteriormente por
chamada explícita à API preload na janela autenticada, sem senha.
Não executar até concluir a implantação isolada do backend.

Três testes novos de autorização/revogação por janela com objetos
simulados, esperados 15 aprovados no total. Não comprovam eventos
Electron reais, nem isolamento do cliente local que disputa a porta.
Flag permanece ausente por padrão. Nenhuma dependência alterada.

### Homologação da autorização de janela

Linux Mint, commit 82dc410: 15/15 testes gateway aprovados, zero
falhas/ignorados, git diff --check sem saída. Autorização IPC
validada com objetos simulados; execução Electron real pendente.
Não habilitar MKM_GATEWAY_NATIVE_LAB até concluir a implantação
controlada e confirmar a porta WinBox no equipamento físico.

### Infraestrutura física pronta para primeira prova

API commit 149c6bc: seis marcadores da fase 3 aprovados na VPS.
Broker e guardião instalados em /opt/mkm-gateway-runtime,
API lab release /opt/mkm-gateway-lab-api, porta 3001, operador 1,
CHECK de escopo LAB-FINAL equipamento 3/reserva 4/WinBox.
Nenhuma promoção de produção. TCP 8291 já homologado.

No worktree desktop, npm ci normal necessário porque os testes
anteriores usaram --ignore-scripts; Electron e node-pty requerem
instalação de binários/ABI. Não aplicar audit fix --force.
Usar túnel SSH local loopback 13001 para VPS loopback 3001,
MKM_API_ENV=lab MKM_GATEWAY_NATIVE_LAB=1 npm run dev.
Autenticar pela tela normal de laboratório, abrir DevTools F12
na janela principal e chamar await window.api.winbox.open('3').
O handler e preload já existem; não adicionar botão nem habilitar
caminho legado para testar. Resultado success/sessionId é apenas
spawn, não autenticação. WinBox deve usar endereço temporário
127.0.0.1:porta, senha de conta humana de teste inserida na UI,
sem salvar credenciais, sem endereço direto/MAC. Listener local
de uso único e janela de aceite de 30s; comportamento nativo
ainda incerto, inclusive tentativa inicial com credenciais em
cache, reconexão ou múltiplos sockets. Se falhar, registrar apenas
erro não sensível e fase; não enviar senha/JWT/ticket. Fechar
WinBox e verificar recibo central. Não abrir outras sessões
WinBox durante a prova. Limpar conta temporária após teste.

### WinBox físico: primeira prova aprovada

10/12/2026: operador confirmou os sete itens da prova inicial.
Capturas mostram IPC success/sessionId, endereço temporário
127.0.0.1:42075 e usuário de teste mkm-winbox-lab ativo no RouterOS
via WinBox com origem 10.10.0.1. A senha foi digitada manualmente.
Erro SyntaxError no DevTools decorreu de comando RouterOS
digitado no console JavaScript, não de falha do gateway.
Remember password aparece marcado; não presumir ausência de
cache nativo. Revogar a conta temporária após teste, remover
eventual registro salvo e não reutilizar a senha.
Recibos centrais e revogação ativa pendentes. Não declarar
autenticação automática, proteção contra captura local ou
prontidão de distribuição. Nenhuma alteração de código nesta rodada.

### Decisão definitiva de autenticação humana

Aprovado pelo responsável do projeto: MKM abre WinBox nativo no endereço
loopback temporário e fornece o transporte autorizado; o técnico
preenche suas credenciais na UI do WinBox. Não haverá coleta, armazenamento
ou injeção de credenciais humanas, nem criação de usuário administrativo
pelo provisionamento. A proposta anterior de credenciais humanas
temporárias e login automático fica descartada. Não utilizar a identidade
mkm-maintenance. O launcher gerenciado atual já passa somente endereço
loopback; não modificar para adicionar usuário/senha. O cache próprio
do WinBox é externo ao SaaS; não prometer que portas efêmeras preservam
associação de credenciais salvas. Corrida local, UX, encerramento e
revogação continuam pendentes. Caminho legado de auto-login ainda
existe e deverá ser migrado/removido de forma controlada para cumprir
a decisão em todo o produto; não remover dados existentes nesta rodada.
SSH gerenciado deverá seguir autenticação humana independente, sem
chave de manutenção, com verificação estrita de identidade do host.
Não distribuir antes da revisão das dependências de desenvolvimento.

### Etapa 10.4B — preparador OpenSSH com pin estrito

API commit 666b0c3 homologado em PostgreSQL descartável e sete
testes Node. Lab físico ainda em 032, escopo somente WinBox.
Novo pinnedSshLaunch.mjs, Linux/desenvolvimento lab/equipamento 3
apenas, prepara argumentos de /usr/bin/ssh, sem spawn ou IPC.
Destinatário exclusivamente 127.0.0.1:porta efêmera do túnel
fornecido internamente. Usuário humano validado, recusa identidades
mkm-maintenance e mkm-monitor. Pin SHA256 canônico proveniente
do recibo autenticado SSH (integração pendente).
HostKeyAlias estável por equipamento; KnownHostsCommand executa
helper /bin/sh em diretório temporário 0700, arquivo 0600, contém
somente política de identidade pública. Helper aceita ORDER sem
chave e HOSTNAME somente com alias exato, tipo ssh-rsa e blob
base64; calcula fingerprint com ssh-keygen real e devolve chave
somente quando coincide com o pin. StrictHostKeyChecking=yes,
arquivos known_hosts globais/do usuário excluídos desta consulta,
sem TOFU, atualização automática, algoritmo SHA1 legado, DNS,
configuração SSH externa, forwarding, proxy ou multiplexação.
OpenSSH ainda valida a assinatura criptográfica do servidor.
BatchMode=yes e publickey apenas: usa chaves humanas locais
ou ssh-agent, sem senha ou prompt de passphrase nesta fase.
Não concede permissões no roteador, não importa chave humana,
não altera política SSH global nem usa chave de manutenção.
close idempotente encerra túnel e tenta remover helper; fechamento
remoto também limpa. Futuro gerenciador PTY deve chamar close
em todos os caminhos, inclusive falha de spawn e revogação.
Quatro testes novos exercitam chaves RSA reais, ssh -G, recusa
de entradas e limpeza. Rodar node --test tests/gateway/*.test.mjs
no Mint (esperados 19 aprovados). Testes ainda não executados no
ambiente real: este preparador não constitui handshake SSH
com servidor nem integração com a UI. Próxima etapa: integrar
ticket/pin do backend ao túnel SSH, gerenciar processo e vida
da sessão, teste de servidor descartável com pin correto/incorreto,
e somente depois ampliar escopo lab e homologar RouterOS físico.
Nenhuma nova dependência ou alteração de runtime ativo.

### Homologação 10.4B e integração 10.4C

Linux Mint, commit 7f11d3a: 19 testes gateway aprovados, zero
falhas/ignorados. Chaves RSA reais, helper de pin, configuração
efetiva ssh -G, recusas e limpeza passaram. Não é prova de
handshake SSH com servidor real.

managedSshLaunch.mjs valida entrada estrita {equipmentId:'3',
username}, ambiente lab exato e identidade humana; não aceita
host, porta, senha, chave ou fingerprint fornecido pelo renderer.
Solicita recibo autenticado antes de iniciar OpenSSH, pois o
fingerprint público precisa estar disponível para verificar o host.
Valida formato/expiração do ticket, access token e pin; abre listener
loopback de uso único com o mesmo recibo/token, sem nova emissão.
O prazo de 60 s continua contado desde emissão; cancelamento
antes do claim pode deixar ticket não utilizado até expirar.
A chamada HTTP atual não é abortável pelo adaptador, mas resultados
tardios não devem abrir túnel após cancelamento. O serviço usa
apiRequest com o mesmo token da emissão para redemption, sem
retry/refresh automático nessa operação; sessão expirada deve
ser recuperada pelo fluxo normal de autenticação.

gatewayTunnelService mantém limite compartilhado de 16 túneis
e preparações, abortados no logout/before-quit. Gerenciador PTY
possui fechamento do transporte ao sair, fechar aba/janela,
falhar spawn, exceder limites ou revogar; fechamento remoto
solicita kill somente do PTY correspondente. Callback de sessão
antiga não pode matar uma substituta de mesmo ID. Handler
terminal:create admite managedSsh em modo lab não empacotado
com MKM_GATEWAY_SSH_LAB=1, mutuamente exclusivo com ssh legado
e diagnostic. Carrega node-pty antes da emissão do ticket,
cancela preparações no fechamento da aba e revogação da janela,
não repassa recibo ou token ao renderer. A autorização por
janela existente permanece; revisão mais ampla de trocas de
sessão/login concorrentes ainda pendente antes da promoção.

Sete testes novos (gateway esperado 26), incluindo uso único,
recusas, cancelamento tardio, falha de preparação/spawn, saída
natural, fechamento de janela e fechamento remoto isolado.
Executar em conjunto com tests/terminal/*.test.mjs para
regressão do gerenciador existente. Fixtures simulam HTTP,
túnel e PTY; não equivalem à execução Electron real nem
handshake OpenSSH/RouterOS. Não há nova tela nem botão.
Não habilitar flag SSH física agora: banco lab permanece 032
e restrição WinBox, API ainda não entrega pin nesse ambiente.
Próxima etapa: prova de handshake real, correta/errada identidade,
preparação de conta/chave humana já autorizada, atualização
controlada do lab para 033 e ampliação apenas para SSH no
LAB-FINAL. Manter autenticação por chave local/agent; nenhuma
senha ou chave de manutenção será armazenada/transferida pelo
MKM. Sem nova dependência, implantação ou alteração do RouterOS.

### Etapa 10.4D — interface experimental SSH

Mint commit 158c311: 59/59 testes aprovados, 26 gateway e 33
terminal, sem falhas/ignorados. Warning de tipo de módulo não
impeditivo. Terminal existente agora consulta modo via IPC
autorizado terminal:connection-mode: managed-lab somente em
Linux, dev, ambiente lab e MKM_GATEWAY_SSH_LAB=1; disabled
no lab sem flag; legacy fora do lab. O painel lista somente
LAB-FINAL id 3/reserva 4/transport isolated no modo gerenciado,
fixa porta 22 e exige nome de usuário humano informado no
formulário, sem senha/seleção de chave privada. O modo legado
filtra equipamentos gerenciados sem acesso direto. Aba mantém
managedSsh independente de ssh legado/diagnostic; TerminalEmulator
encaminha ao handler existente, sem anunciar pin verificado
antes do handshake. MKM CLI ainda não integrado ao gateway.
Um teste adicional de reducer; regressão esperada 60 testes.
Não alterar tema nem construir distribuição.

Após instalação physical-lab-ssh.sh na VPS, iniciar app com
MKM_API_ENV=lab MKM_GATEWAY_NATIVE_LAB=1 MKM_GATEWAY_SSH_LAB=1
npm run dev e ssh-agent pessoal com chave autorizada no RouterOS.
Usar Terminal > Conexão SSH > LAB-FINAL > usuário humano >
Conectar. Verificar identidade do router com /system identity print.
Fechar aba e verificar recibo no banco. A conta/chave de teste
é preparada exclusivamente pelo técnico, fora do MKM; nenhuma
senha humana é armazenada. UI e handshake físico ainda não
executados. Não ampliar escopo, habilitar senha SSH ou alterar
usuário técnico de manutenção. Não repetir testes já aprovados
isoladamente; regressão conjunta ao atualizar o worktree.

### Etapa 10.4E — senha no terminal, sem cofre humano

Prova física 10/12/2026: terminal integrado mostra prompt
[mkm-ssh-lab@LAB-MIKROTIK], RouterOS 7.22.2; autenticação por
chave pessoal aprovada na captura. Recibos de encerramento e
prova negativa de handshake continuam pendentes.
Decisão explícita: técnico seleciona equipamento, informa
usuário RouterOS (mesmo do WinBox se possuir policy ssh),
digita senha diretamente no prompt OpenSSH. Não gerar/importar
chave humana obrigatoriamente; quem já tem chave pode usar
OpenSSH/ssh-agent. pinnedSshLaunch: PreferredAuthentications
=password,publickey, PasswordAuthentication=yes, BatchMode=no,
NumberOfPasswordPrompts=1 por processo. Keyboard-interactive,
GSSAPI, hostbased, forwarding e configurações externas continuam
desabilitados; pin e StrictHostKeyChecking=yes inalterados.
Sem prompt de confirmação de host novo/TOFU. Não adicionar
senha à estrutura managedSsh, ticket, argv, ambiente, logs ou
banco. Entrada digitada atravessa xterm/IPC/PTY local em memória
até o OpenSSH; não equivale a isolamento de um renderer
comprometido ou proteção contra keylogger local. Backend recebe
SSH cifrado; não implementar gravação da entrada/transcrição.
UI orienta prompt nativo e chave opcional. Teste ssh -G atualizado.
Senha é opção somente se RouterOS aceitar; não mudar políticas
do roteador pelo desktop, não fazer fallback inseguro.
Ainda restrito ao LAB-FINAL/dev, sem nova dependência.
Regressão anterior 59 aprovada; executar testes gateway/terminal
conjuntos após atualização. A prova física por senha ainda está
pendente, assim como migração do fluxo legado que armazena
credenciais humanas e revisão de isolamento local.

### Homologação física 10.4E

10/12/2026: operador confirmou execução dos procedimentos VPS/Mint
e conexão SSH por senha sem necessidade de gerar chave pessoal.
Captura mostra prompt admin@LAB-MIKROTIK, RouterOS 7.22.2, aba
SSH · LAB-FINAL e indicação SSH via gateway. API e9ff2d4 teve
30/30 testes aprovados. Contagem final dos testes Mint após
047ffe8 não foi fornecida; não inventar resultado.
Fluxo principal 10.4 aprovado. Continuam pendentes recibos
centrais SSH, revogação ativa física e prova negativa de pin
em handshake completo. Próxima etapa 10.5: integrar WinBox
e SSH à interface definitiva, remover dependência de DevTools,
mostrar disponibilidade de acesso gerenciado de forma coerente
com autorização backend. Não ampliar escopo físico atual
nem introduzir senha/geração de chaves humanas; revisar
armazenamento de credenciais legadas antes de distribuição.

### Etapa 10.5A — integração da página Conexões

Conexoes.jsx passa a listar o inventário completo por equipment:list,
em vez de depender da lista de probes diretos (vazia em lab). Modos
WinBox/SSH são consultados por IPC autenticado, sem emitir tickets.
connectionCards.mjs separa estado do monitoramento, escopo local e
autorização efetiva: apenas equipamento 3/reserva 4, transport isolated,
lifecycleStatus managed, flags individuais, Linux/dev/lab. A UI não
interpreta administrativeAccess=false (bloqueio de acesso direto) como
permissão de conexão direta nem como negação do gateway. A emissão/claim
no backend continua sendo a autoridade final. Não há fallback direto.
Arquivados, isolando, desconhecidos e fora do escopo não abrem gateway.

Para gerenciados, utiliza último estado do monitoramento persistido
(overview, primeira página de até 100 itens). Observação online/offline
somente com host correspondente, enabled=true e last_check_at até 120s
antes de as_of; ausente, inválida, fora da página, desabilitada ou antiga
fica SEM DADOS, não OFFLINE. Isso não mede portas administrativas nem
garante autorização. A consulta não dispara coleta. Limite conservador
de frescor e página inicial são decisões provisórias para o lab; futura
escala requer paginação/coerência de estado com polling configurável.
Probes diretos de legado permanecem fora do lab, filtrando reservas,
transport isolated, lifecycle divergente e administrativeAccess=false.
Erro de inventário/modos invalida cartões para abertura; falha de
observação deixa status desconhecido. Busca e atualização a cada 30s.

Botão WinBox gerenciado invoca o handler existente, sem DevTools;
resultado IPC success significa abertura do cliente, não login.
Botão SSH abre formulário de usuário humano no cartão e, mediante
confirmação, navega para /terminal e adiciona aba no mesmo reducer.
MainLayout possui o estado das abas e fornece callback via Outlet
context; Terminal permanece montado, limite 6 mantido, abas anteriores
preservadas. Nenhuma senha, ticket ou destino escolhido pelo usuário
é incluído em URL/estado do roteador React. O OpenSSH já homologado
solicita a senha no PTY e mantém pin estrito. Painel SSH existente
também exige ciclo de vida managed para o modo gerenciado.

Legado: WinBox deixa de consultar /equipments/:id/credentials e
passa a buscar somente metadados /equipments/:id, validar id/host/porta
e enviar exclusivamente endpoint ao binário nativo. Recusa gerenciado
e revalida autorização da janela imediatamente antes do spawn.
O acesso direto legado permanece restrito ao ambiente não lab, não é
gateway e ainda não tem revogação central do processo detached.
Não apagar senha legada do banco: ainda é necessário revisar consumidores
do monitoramento e API, migrar credenciais técnicas e planejar expurgo
controlado, inclusive backups. O endpoint antigo da API não foi removido
nesta fase. Autenticação e autorização RouterOS continuam independentes.

Sete testes novos: seis para modelo de cartões, formação de pedido SSH,
abas e lançamento legado sem senha, mais um de capacidade/autorização
WinBox. Esperados 67 testes gateway+terminal (60 anteriores + 7);
execução e validação visual ainda pendentes. Sem dependência, migration,
mudança em VPS ou RouterOS. Não liberar flags de provisionamento nem
promover produção nesta rodada. Próximos: homologar a UI, fechar recibos
SSH, revisar capacidades backend por protocolo em escala, completar
desativação de credenciais legadas e etapa 10.6 de revogação física.

### Correção de inicialização da interface 10.5A

Mint commit 07095d2: 67/67 testes aprovados, git diff --check
sem saída, Main e preload compilados. Renderer falhou no Vite
por ausência da chave de abertura de Terminal.jsx, introduzida
na refatoração do estado compartilhado. Corrigida no commit
5a65cd2. Novo teste de sintaxe JSX usa o ESLint já instalado,
sem dependências novas, para cobrir os cinco componentes de
integração. Rodar somente esse teste e iniciar npm run dev;
não repetir os 67 testes já aprovados nesta correção. A prova
visual permanece pendente. Nenhuma mudança em VPS ou RouterOS.

### Etapa 10.6B — fronteiras de identidade e fechamento do desktop

10.5A: operador confirmou abertura, interface Conexões e fluxos
WinBox/SSH. 67/67 testes originais passaram, correções JSX/ESLint
permitiram inicialização. TLS do roteador divergiu do certificado
autorizado e foi recuperado; causa original não determinada.
10.6A: revogação central física comprovada, sessões 11/12,
recibos após 1,059/1,377 s, respectivamente; não é SLA.

Revisão 10.6B: login/restore/logout exigem janela e frame confiáveis;
revogam acesso local dos terminais e WinBox e túneis pendentes antes
de autorizar a nova identidade. Login/logout concorrentes recusados.
sessionGate.mjs serializa leitura/refresh e substituição do arquivo
de sessão, incrementa época no login/logout e impede leitura/retry
de requisição antiga sob nova identidade. Refresh que já obteve
rotação remota conserva temporariamente o token rotacionado para
a revogação enfileirada; chamador antigo é recusado e novas leituras
bloqueadas durante transição. Logout termina com limpeza local mesmo
se chamada remota falhar; erro de rede não é prova de revogação
central. Login explícito tenta revogar sessão anterior antes de
nova autenticação. Restore compartilha refresh na mesma época,
mantém guardas de autorização por janela. Fechar aplicativo mantém
sessão SaaS persistida para restauração normal, mas fecha acessos
administrativos locais; não equivale a logout central.
WinBox agora usa mesmo access token na emissão e consumo do ticket,
sem retry automático, propaga abort do proprietário para listener
pendente; SSH verifica época antes/depois da emissão. Em 401,
consulta normal pode renovar sessão e usuário pode tentar novamente.
Não há cancelamento de transação remota que já foi iniciada;
epoch impede uso da resposta antiga e revogação central encerra
claims, tickets não usados expiram. Sem mudança no pin real,
sem fallback direto e sem nova dependência.

Três testes de gate verificam refresh concorrente/logout,
requisição antiga na troca de identidade e recuperação de fila
após falha. Execução da regressão e prova física ainda pendentes.
Script separado tests/gateway/physical-pin-rejection.mjs usa
somente ambiente lab via encaminhamento SSH existente, recebe
login SaaS de operador 1 por stdin sem argumentos/env/arquivo,
abre sessão de teste isolada e ticket SSH de equipamento 3.
Troca pin apenas na entrada da preparação SSH do próprio teste,
não no banco, não no processo Electron. OpenSSH real, autenticação
por senha e chave desativadas no teste, modo batch, verifica que
host ofereceu o pin legítimo e que o helper/host key rejeitou
antes da autenticação. Fecha túnel e revoga sessão SaaS do teste.
Não imprime senha, ticket, tokens, nem stderr bruto. Falha em
rede/logout não deve ser interpretada como sucesso. O script
não faz parte do caminho de execução do aplicativo.

Atenção: loopback TCP ainda não comprova identidade do processo
local que conecta primeiro; outro processo local pode disputar
a porta (DoS/consumir transporte). Não permite por si só acesso
administrativo sem credenciais RouterOS, mas não é proteção
contra máquina/usuário comprometido. WinBox não tem pin de host
independente implementado pelo MKM. Caminho SSH tem pin estrito.
Não promover produção/distribuição nesta fase; provisionamento
automático das novas regras de acesso, revisão do legado/backup
e fronteiras de segurança local permanecem pendências de promoção.

### Recibo físico 10.6B — 10/12/2026

Mint, commit 6362d08: 71/71 testes aprovados, zero falhas/ignorados,
git diff --check sem saída, Main/preload compilados e UI operacional.
Warning MODULE_TYPELESS_PACKAGE_JSON já conhecido, sem alteração
global do tipo de módulo. Operador confirmou logout e fechamento
do aplicativo com WinBox/SSH ativos. VPS confirmou encerramento
das sessões 15–18, auditoria, sockets fechados, revogação da sessão
SaaS no logout, PIDs e monitoramento preservados. Prova de pin
negativo real: sessão 19, marcadores
GATEWAY_SSH_PHYSICAL_PIN_REJECTED_BEFORE_AUTH_OK e
GATEWAY_SSH_PROBE_AUTH_SESSION_REVOKED_OK. O recibo SQL final da
sessão 19 ainda será conferido na regressão final.

Log tardio terminal:close após logout: unmount React solicita
limpeza quando Main já revogou acesso e encerrou PTYs. Corrigido
em aecbc05: origem continua validada, close com ID válido em janela
já revogada retorna sem executar ação; create/write/resize/ack
continuam exigindo autorização. Correção ainda não executada no
Mint; incluir na regressão final, sem repetir toda a prova física
imediatamente. 10.6B homologada quanto aos cenários executados,
não significa aprovação para produção.
