# Diário de desenvolvimento — 08/12/2026

## Terminal híbrido v1 — do shell local à MKM CLI

Continuação do [diário de 07/12/2026](diario-dev_07-12-26.md).
O backend já havia sido consolidado na main (2d2fc92) após os ensaios
de throughput, locks, latência, resiliência e retenção, documentados
nos repositórios da API e do simulador. O desenvolvedor confirmou a
implantação e retomou o Electron no Linux Mint, com npm run dev.
Banco no início do dia: 31,06 MiB. Não houve alteração do servidor
ou do esquema PostgreSQL nesta etapa.

## 1. Planejamento e branch

A aba Terminal existente era uma opção de navegação sem implementação.
Escolhemos um terminal híbrido: shell real do sistema, diagnósticos
locais, SSH remoto e interpretador próprio integrado à aplicação.
A pasta pessoal do usuário é o diretório inicial do shell, não a pasta
do projeto, pois o MVP será empacotado para técnicos.

Branch feature/integrated-terminal criada a partir de
feature/monitoring-sync (768e62a). main preservada.
Dependências @xterm/xterm, @xterm/addon-fit e node-pty instaladas
no notebook, recompiladas para Electron e versionadas em df6f3ac.

## 2. Terminal local

Commits 4c2af26 e 6cbb6d1. Xterm.js renderiza terminal, FitAddon
ajusta dimensões, Node-PTY executa shell real no Main.
Criamos resolvers de shell, gerenciador de sessões, handlers IPC,
componentes React e testes. Ambiente limitado, sem injeção de
tokens, origem/frame autorizados, cleanup e controle de fluxo.
O usuário confirmou os nove critérios funcionais: shell, comandos,
cores, histórico/TAB, Ctrl+C, resize, nova sessão e encerramento.
Primeira captura mostrou ifconfig e a interface VPN local.

## 3. Múltiplas sessões persistentes

Commit bd38c9f. MainLayout mantém Terminal montado durante a navegação.
Até seis abas por janela, doze PTYs globais, nomes editáveis,
limpeza, maximização, fechamento individual/coletivo e status.
Sessões não são gravadas em disco; logout encerra e descarta tudo.
O desenvolvedor abriu seis abas, inclusive SSH manual para VPS,
renomeou, navegou, limpou, maximizou e confirmou perda de sessões
no logout. Sem alterações de backend.

## 4. Diagnósticos rápidos

Commits 33214d6 e 9bb1df7. Painel recolhível, equipamento cadastrado
ou endereço manual, ping, traceroute, DNS, TCP, interfaces, rotas,
WireGuard. Executáveis/argumentos validados no Main, sem shell
intermediário; cada teste ocupa aba própria, só aceita Ctrl+C.
O primeiro traceroute falhou por ferramenta ausente; após instalação,
a execução foi confirmada. Capturas: ping com 10/10 pacotes e
latência média 311,852 ms até o roteador; traceroute até 8.8.8.8
em oito saltos e google.com em seis; DNS IPv4/IPv6; porta 8291
acessível; interfaces e rotas locais exibidas. wg show retornou
Operation not permitted, esperado sem elevação. Não rodar Electron
como root. Suíte confirmada: 15 aprovados, zero falhas, skips ou
cancelamentos, 557,133 ms. Main e preload compilaram em dev.

## 5. SSH integrado

Commits aa9d2a1 e 31fc962. Seleção de equipamento, host e usuário
consultados novamente pela API, porta SSH independente de WinBox.
OpenSSH via PTY, StrictHostKeyChecking=ask, sem aceitar mudança de
chave automaticamente, sem forwarding, sem senha recuperada da API.
Cancelamento de inicialização pendente ao fechar aba/logout.
O desenvolvedor habilitou o serviço SSH no roteador de laboratório
e confirmou sessão RouterOS 7.22.2, cores e comandos remotos.
A auditoria central e autenticação automática continuam pendentes.
Não há saída de teste da suíte de 21 nesta etapa.

## 6. MKM CLI

Commit c088060. Interpretador próprio no Renderer, uma aba por janela,
15 comandos, histórico de 100 comandos, TAB, clear/Ctrl+L e exit,
saída limitada a 100 mil caracteres. Consultas usam API existente;
ping/trace/tcp/ssh abrem as sessões já desenvolvidas e winbox usa o
lançador existente. Não é shell, não dispara coleta, não cria PTY.
Comandos e detalhes estão em [terminal-integrado.md](terminal-integrado.md).

Validação: help, devices, status, info, links, solicitação de abas
ping/SSH e lançamento WinBox. Encontramos erro no comando vps:
tratamento incorreto do envelope IPC. Corrigido em 702a7d2, com
helper compartilhado pela página Minha VPS e CLI. Implementado
filtro incidents ID e mensagem de um comando por Enter.
Validação seguinte: vps retornou 11,5% CPU, 512,23 MiB RAM,
6,76 GiB disco e 32,29 MiB PostgreSQL; todos os seis serviços
reportaram active. Banco cresceu 1,23 MiB entre as duas observações.
incidents 1 não encontrou abertos; incidents 1 all exibiu quatro
resolvidos. wireguard 1 exibiu peer ativo mas idade —.

## 7. Revisão final e consolidação

A revisão do contrato da API identificou handshake_age_seconds
como string BIGINT (cast TEXT no SQL). A CLI rejeitava strings
em seu formatador numérico. Reutilizado formatDuration do Monitoramento
e acrescentado teste para zero, string decimal, status e dados obsoletos.
Ajuste publicado junto à documentação, sem inventar valor de handshake.
Adicionado script npm test para executar a suíte completa: 33 testes
de Terminal e sete de VPS (40 esperados). Resultado final pendente,
pois o ambiente do assistente não conseguiu clonar o repo para
executar Node; não há acesso ao notebook. Validação real deve incluir
npm test, npm run dev e consulta wireguard 1, além de abrir Minha VPS.
README e arquitetura atualizados com retenção 2/30/365, intervalos,
página VPS, sincronização e terminal, preservando os registros
históricos. Branch feature/integrated-terminal consolidada, main
preservada até MVP.

## 8. Resultado e pendências

Cinco etapas implementadas e validação funcional concluída
no Linux Mint. Suíte final e handshake confirmados na seção 9.
Windows/macOS, empacotamento, auditoria SSH, autenticação automática
e exposição local de senha WinBox em argv seguem como pendências.
Isolamento WAN e dimensionamento anual continuam pendências da API.
Não adicionar funcionalidades ao Terminal antes do MVP sem necessidade.
Próximo marco: demais páginas do Electron e MVP interno, mantendo
npm run dev até a etapa de empacotamento.

Fonte: código e histórico dos repositórios GitHub, logs e capturas
fornecidos pelo desenvolvedor em 08/12/2026. Os dados são registros
históricos; nenhuma execução SSH/VPS ou teste de interface independente
foi realizada pelo assistente.

## 9. Homologação final — 08/12/2026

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
