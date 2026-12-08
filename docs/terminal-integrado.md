# Terminal integrado — etapa 1

Branch feature/integrated-terminal, base 768e62a.
A rota /terminal abre uma sessão local explícita, em pasta pessoal,
com xterm.js e FitAddon no Renderer e node-pty no Main. Dependências
instaladas pelo desenvolvedor localmente: @xterm/xterm, @xterm/addon-fit,
node-pty; package.json e lockfile deverão ser commitados juntos após
validar a instalação. Recompilar para Electron com electron-rebuild
se necessário. O código não altera API ou PostgreSQL.

Sessão única por janela, sem persistência ao navegar nesta primeira etapa.
IPC verifica janela registrada, frame principal, URL e login/restauração
bem-sucedidos; logout revoga acesso imediatamente. Fecha PTY ao desmontar
página, sair, fechar janela, perder processo renderer ou navegar documento.
O shell tem permissões do usuário local; não é sandbox e processos
deliberadamente desacoplados podem sobreviver. Não injeta tokens nem
credenciais, herda conjunto limitado de variáveis de ambiente, não registra
entrada/saída do terminal. Não modifica shell profiles. Limita dimensões,
tamanho de entrada e saída pendente; pausa/retoma PTY com ACK do renderer.
O limite não equivale a isolamento de um renderer comprometido.

Validação: node --test tests/terminal/*.test.mjs e npm run dev.
Abrir Terminal, Iniciar, executar pwd, ls --color=auto, cd /tmp,
ping 127.0.0.1, Ctrl+C, resize, exit e nova sessão. Verificar sair da
página e logout. Linux Mint é o primeiro alvo; Windows/macOS e
empacotamento ainda não homologados. SSH, múltiplas abas persistentes,
diagnósticos rápidos e MKM CLI serão etapas posteriores.

## Etapa 2 — múltiplas sessões persistentes

Etapa 1 aprovada funcionalmente pelo desenvolvedor no Linux Mint;
dependências e lockfile versionados em df6f3ac. A rota /terminal agora
é atendida pelo MainLayout autenticado: a página fica montada e oculta
fora da rota, sem mover ou recriar os emuladores. Cada aba mantém PTY,
diretório, scrollback e entrada próprios, inclusive ao navegar pelas
demais páginas. Sessões ocultas continuam processando saída e ACKs;
resize e foco só ocorrem quando visíveis. Não há persistência em disco,
recuperação após reload, logout, encerramento ou falha do renderer.
Os limites são 6 abas por janela (incluindo encerradas) e 12 PTYs
simultâneos na aplicação, com validação adicional no Main.

Ações: nova sessão, alternância, lápis ou duplo clique para renomear
(Enter confirma, Escape cancela), limpar saída via Xterm.clear (não
executa comando nem cancela processo), maximizar/restaurar, X para
encerrar aba e lixeira com confirmação para encerrar todas. Saída
natural mantém a aba legível até fechamento. O Main mantém as
proteções IPC, ambiente limitado e cleanup da etapa anterior.
Processos deliberadamente desacoplados do PTY podem sobreviver.
Sem novas dependências, mudanças da API ou PostgreSQL.

Validação: node --test tests/terminal/*.test.mjs (9 testes esperados)
e npm run dev. Abrir duas abas, deixar ping contínuo em uma, trocar
para a outra e navegar ao Dashboard; retornar e verificar saída nova
e diretório preservado. Renomear, limpar, maximizar/restaurar, encerrar
uma aba sem interromper a outra, encerrar todas e verificar logout.
Testes novos usam PTYs falsos e estado puro, não substituem validação
real da interface. Windows/macOS e empacotamento ainda pendentes.

## Etapa 3 — diagnósticos rápidos

Etapa 2 aprovada funcionalmente pelo desenvolvedor no Linux Mint:
seis abas, renomeação, navegação, limpeza, maximização e logout.
A barra recolhível permite selecionar equipamento cadastrado (lista
consultada ao abrir/retornar ou atualizar) ou endereço manual.
Ping contínuo, traceroute numérico, DNS, TCP (porta padrão 8291),
interfaces, rotas e WireGuard local. Nenhum diagnóstico é executado
automaticamente. Cada execução abre uma aba independente, usa PTY
com executável e argumentos definidos no Main, sem escrever comandos
em shell interativo; aceita apenas Ctrl+C. Saída fica legível após
término e as abas permanecem durante navegação. Acesso IPC e limites
anteriores preservados. O alvo pode ser qualquer IP/DNS permitido
pela rede local, não é restrito aos equipamentos cadastrados.
A lista de equipamentos usa o endpoint existente, sem credenciais
adicionais e sem alterações na API.

Linux: ping, traceroute, nslookup, nc, ip addr/route, wg show.
Windows: ping -t, tracert -d, nslookup, PowerShell Test-NetConnection,
ipconfig /all, route print, wg.exe em instalação padrão.
macOS: ping/ping6, traceroute/traceroute6, nslookup, nc,
ifconfig -a, netstat -rn, wg show. Caminhos de executáveis conhecidos
são verificados no Main; ausência gera erro legível. Validação de
IP/DNS ASCII e porta 1–65535; não aceita URL, zone ID IPv6 ou opções.
PowerShell usa script fixo com parâmetros estritamente validados.
Não há sudo automático nem consulta de chaves privadas WireGuard.
O wg show pode exigir privilégios; a saída de erro é exibida.
Não há dependências npm adicionais, novos endpoints ou migrations.
Ferramentas Linux opcionais: traceroute, dnsutils, netcat-openbsd,
wireguard-tools. Não instalar automaticamente.

Validação: node --test tests/terminal/*.test.mjs (15 testes esperados)
e npm run dev. Selecionar equipamento ou IP manual, testar ping/Ctrl+C,
porta TCP, DNS, rotas, interfaces e WireGuard; verificar ausência de
ferramenta e fim natural. Windows/macOS e PTY real ainda não
homologados para esta etapa; testes automatizados usam fakes.

## Etapa 4 — SSH integrado (primeira versão)

Etapa 3 homologada pelo desenvolvedor em 08/12/2026: 15/15 testes
automatizados, zero falhas, skips ou cancelamentos; Linux Mint:
ping, traceroute por IP/DNS, DNS, TCP, interfaces e rotas aprovados;
wg show executado mas bloqueado pelas permissões esperadas.
O erro inicial de traceroute ausente foi tratado e a ferramenta
funcionou posteriormente.

O painel SSH seleciona equipamento existente e porta SSH (22 por padrão,
não usa a porta WinBox). O Main consulta GET /equipments/:id e compara
host/usuário com o destino apresentado, recusando alteração do cadastro.
Não consulta /credentials nem automatiza senha. Abre OpenSSH do sistema
em PTY, sem shell intermediário. Autenticação interativa por senha
digitada pelo técnico ou chaves padrão/agent local. Não registra entrada
ou saída e não salva senhas; entrada manual passa por Renderer/IPC.
Configuração SSH externa ignorada com -F none (requer OpenSSH compatível),
preservando known_hosts padrão. StrictHostKeyChecking=ask, sem aceitar
chave nova automaticamente: confirmar fingerprint por fonte confiável
antes de autenticar. Chave alterada é recusada; não apagar known_hosts
para contornar aviso. Sem encaminhamento de agente, X11 ou portas,
multiplexação ou escapes do cliente. Timeout de conexão de 10 s,
keepalive de 15 s/3 tentativas. Não enfraquece algoritmos SSH.

Sessões independentes e persistentes na navegação, limite existente
de 6 abas/12 PTYs, encerramento em logout, fechamento e perda do
renderer. Indicador cliente SSH ativo significa processo iniciado,
não autenticação confirmada. Saída permanece após desconexão.
Não há registro central de auditoria SSH nesta versão; acesso automático
à senha cadastrada e auditoria de conexão são pendências explícitas.
Não há alteração da API, PostgreSQL ou dependências npm.

Testes: 21 esperados via node --test tests/terminal/*.test.mjs,
incluindo 6 novos de validação/PTY/estado. Testar em Linux Mint com
equipamento autorizado e SSH habilitado: selecionar, conferir chave,
autenticar, /system resource print, navegar e retornar, /quit,
porta indisponível e logout. Windows/macOS e OpenSSH real ainda
não homologados nesta etapa. Sem ativar SSH automaticamente no router.

## Etapa 5 — MKM CLI

SSH validado funcionalmente pelo desenvolvedor no RouterOS 7.22.2,
após habilitar o serviço no equipamento de laboratório. A saída dos
21 testes anteriores ainda não foi fornecida.

A MKM CLI é uma aba lógica no Renderer autenticado, não um shell ou
PTY. Um botão MKM CLI abre ou seleciona a única aba desse tipo por
janela, ocupando uma das seis vagas. Interface textual monoespaçada,
histórico em memória (100 comandos), Tab para completar comandos,
Ctrl+L/clear, exit, máximo de 256 caracteres por comando e 100 mil
caracteres de saída; nenhuma persistência após logout/reload.
Um comando por vez, sem eval, execução de shell ou IPC arbitrário.
Aceita prefixo mkm opcional. Consultas usam APIs já expostas pelo
preload, sem novos endpoints ou dependências. A autorização continua
nos serviços existentes. Não é uma nova fronteira de segurança.

Comandos: help, devices [página], status, info ID, ping ID, trace ID,
tcp ID PORTA, ssh ID [PORTA], winbox ID, links ID [página],
wireguard ID [página], incidents [open|resolved|all] [página],
vps, clear, exit. Páginas de 50 itens, padrão primeira; incidents
padrão open. Consultas preservam valores desconhecidos/desatualizados
e não declaram caminho WAN verificado. Não disparam coleta RouterOS.
info não inventa identidade ou versão que não constam na API.
ping/trace/tcp/ssh abrem as abas existentes; SSH mantém autenticação
interativa e verificação de host. Fechar a CLI impede abertura de nova
aba a partir de resposta tardia; requisições já enviadas não são
canceladas. WinBox reutiliza o lançador existente (caminho local fixo,
senha em argv no processo principal, não retornada à CLI; risco de
visibilidade local e auditoria ainda pendentes). Não afirma login
bem-sucedido e não controla encerramento de janela WinBox externa.

Validação: node --test tests/terminal/*.test.mjs (29 esperados),
npm run dev. Testar help/devices/status/info/links/wireguard/incidents/vps,
ping/trace/tcp/ssh e winbox com equipamento autorizado, navegação,
histórico, clear, exit, limite de abas e logout. Não há nova dependência,
alteração na API, VPS ou PostgreSQL. A interface e testes novos
ainda precisam de homologação real.

### Correção da homologação MKM (08/12/2026)

O desenvolvedor confirmou help, devices, status, info, links, abertura
solicitada de ping/SSH e início do WinBox. A primeira versão de vps
interpretava o envelope IPC {ok,data,statusCode} como se fosse a
amostra direta. O teste simulado também usava o formato incorreto.
Agora a página Minha VPS e a MKM compartilham unwrapVpsStatus; erros
401, 403 e 429 preservam statusCode e mensagens apropriadas. Não há
alteração no IPC, API ou autorização. O teste usa o envelope real.

incidents aceita filtro opcional por ID do equipamento, por exemplo
incidents 1 (abertos), incidents 1 all, incidents 1 resolved 2.
A sintaxe anterior incidents resolved 2 permanece válida. Para
paginar, indicar status antes da página. Sem status, padrão open.
IDs e páginas são validados e o filtro equipment_id já é suportado
pelo serviço existente. A CLI continua executando um comando por
Enter, sem interpretar comandos concatenados; help explicita isso.
Três novos testes, total esperado 32 na suíte terminal. Testes e
execução no Electron ainda pendentes após esta correção.

## Consolidação para o MVP — 08/12/2026

Após a correção 702a7d2, o desenvolvedor confirmou vps (CPU 11,5%,
RAM 512,23 MiB / 1,92 GiB, disco 6,76 / 37,29 GiB, PostgreSQL 32,29 MiB,
seis serviços ativos), incidents 1 (nenhum aberto), incidents 1 all
(quatro resolvidos) e wireguard 1 (peer ativo). Dados são observações
pontuais, não nova consulta ou garantia de saúde.

Revisão do handshake: o repositório da API retorna p.handshake_age_seconds::TEXT
e o serviço preserva o valor. A CLI testava Number.isFinite diretamente,
ocultando a string decimal válida. Agora usa o formatador de duração
do Monitoramento, com suporte a BIGINT textual, zero e valores inteiros;
não exibe idade para observações não frescas, peer desabilitado ou nunca
conectado. Teste de regressão cobre esses casos. Não foi coletada a idade
real do peer neste turno; a revisão ainda precisa de confirmação visual.

Evidência: terminal local e seis abas validados pelo desenvolvedor,
diagnósticos com 15 testes aprovados e execuções reais (wg show sem
permissão, comportamento esperado), SSH real em RouterOS 7.22.2,
consultas MKM e ações principais. Não há registro de teste individual
de todos os comandos MKM ou confirmação de 21/29/32 testes após
essas revisões; não registrar como aprovados sem saída. A suíte final
contém 33 testes de Terminal + 7 de VPS = 40 esperados, via npm test.
O assistente não conseguiu clonar o repositório no ambiente de execução
por falta de resolução de rede; revisão foi feita pelo conector GitHub.
O Electron real e a suíte final serão verificados no notebook.

Pendências para distribuição: Windows/macOS, empacotamento Node-PTY,
segurança global do Electron e WinBox (senha em argv), autenticação SSH
automática e auditoria central de conexões. Terminal não é sandbox.
O escopo funcional da aba está encerrado para o MVP; branch main
do Desktop permanece intacta. Nenhuma alteração na API/VPS/banco.

## Homologação final — 08/12/2026

O desenvolvedor executou git pull --ff-only para 7ce6422 e
npm test && npm run dev no Linux Mint.

| Indicador | Resultado |
|---|---:|
| Testes | 40 |
| Aprovados | 40 |
| Falhas | 0 |
| Cancelados | 0 |
| Ignorados | 0 |
| Duração | 1773,719731 ms |

Main: 24 módulos transformados, 45,35 kB, 149 ms.
Preload: 2 módulos, 3,34 kB, 80 ms. Servidor Vite e Electron
iniciados. A consulta real wireguard 1 às 18:52:34.564 UTC
retornou equipamento online, peer1 em wg-ubuntu, estado active
e idade do handshake 1min 2s. A correção foi confirmada.

O Node emitiu MODULE_TYPELESS_PACKAGE_JSON ao importar
monitoringFormatters.js, detectando sintaxe ESM em arquivo .js
sem tipo explícito no package.json. Aviso não fatal; não alterar
globalmente type: module apenas para suprimi-lo. Registrar para
revisão futura de módulos/empacotamento.

Terminal híbrido funcionalmente homologado para o MVP interno
no Linux Mint. Os sete testes VPS também passaram; a reabertura
da página gráfica Minha VPS após esta última revisão não foi
explicitamente confirmada neste log. Não houve teste de build de
produção, homologação Windows/macOS ou auditoria integral.
A branch main permanece preservada; nenhuma mudança na API,
VPS ou PostgreSQL. Esta atualização registra evidência, sem mudar
código executável.
