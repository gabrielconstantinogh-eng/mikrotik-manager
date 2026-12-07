# Diário de desenvolvimento — 07/12/2026

## Monitoring v1 — implementação completa do frontend e reorganização arquitetural

Este registro continua o [diário de 29/11/2026](diario-dev-29-11-2026.md), que encerrou a migração do SQLite. Não repete o procedimento de instalação da VPS ou as etapas anteriores de autenticação e CRUD. A implementação do Monitoring Engine, retenção, incidentes e endpoints do servidor é documentada no repositório independente da API.

**Objetivo:** transformar os dados coletados pelo servidor em uma interface de operação diária, permitindo acompanhar equipamentos, interfaces, WANs, túneis e histórico, além de configurar o monitoramento pelo Desktop.

## 1. Ponto de partida

O aplicativo já possuía login, persistência de sessão, CRUD remoto de equipamentos, verificações locais de conectividade e abertura automatizada do WinBox. O PostgreSQL na VPS era a fonte oficial dos dados. O backend de monitoramento já havia sido desenvolvido e validado: sete migrations, Monitoring Engine, Retention Engine, regras de incidentes e dez endpoints REST. A reorganização anterior da API foi publicada no commit `c115f2f` e preservou os 254 testes aprovados.

O ambiente desta etapa foi Linux Mint, Electron Vite, React, Tailwind CSS, Lucide React e RouterOS 7 em um equipamento residencial de laboratório. A coleta ocorre pela VPS, independentemente do aplicativo aberto. Mantivemos a identidade visual escura com a paleta roxa/azul e indicadores de estado, preservando as personalizações locais do desenvolvedor.

## 2. Primeira integração Electron + API

Criamos o serviço de monitoramento do Main Process, os handlers IPC, o namespace `monitoring` no preload e o serviço de acesso no renderer. Reutilizamos o cliente HTTP autenticado existente em vez de expor tokens ao React.

A página principal de monitoramento passou a consumir `GET /monitoring/overview`, apresentar contagens reais e listar os equipamentos com identificação, IP, descrição, favorito, estado, configuração, origem e horários de observação. Foi implementada consulta periódica, pesquisa da página e atualização manual.

### Correção durante a primeira execução

Na primeira inicialização do Electron surgiu `ReferenceError: registerMonitoringHandlers is not defined` no bundle do Main Process. A causa era o import ausente no `src/main/index.js`. Após adicionar o import, a aplicação abriu normalmente. Não foi necessária reinstalação de dependências ou mudança na VPS.

**Resultado observado:** um equipamento cadastrado, um online, nenhum offline e nenhum em outros estados; card TESTE 1 exibindo dados reais.

## 3. Página individual de equipamentos

Tornamos o card clicável e acrescentamos a rota de detalhes `#/monitoramento/:id`, preservando a sidebar e o layout. O serviço passou a consumir `GET /monitoring/equipments/:id`.

Criamos o hook de consulta individual e o componente reutilizável de recursos. A página passou a apresentar CPU, memória, disco e uptime, horários de coleta e informações de configuração, com atualização manual e periódica. Dados desatualizados/indisponíveis não são tratados como valores iguais a zero. IDs BIGINT permanecem strings.

**Exemplo da captura de validação:** CPU 5%, RAM 63,7% (40,77 MiB de 64 MiB), armazenamento 80,81% (12,93 MiB de 16 MiB), uptime 1d 11h 21min. Os valores pertencem à observação da captura, não a uma nova consulta.

## 4. Inventário de interfaces

A página individual ganhou navegação por abas. Visão geral foi preservada e Interfaces tornou-se a primeira aba especializada. Integramos `GET /monitoring/equipments/:id/interfaces`.

Foram desenvolvidos o hook de inventário, a tabela paginada, os indicadores operacionais, o badge de estado e os formatadores compartilhados de contadores/data. A tabela mostra nome, tipo, comentário, classificação, estado, RX/TX acumulado, erros, alertas e última observação. Utiliza BigInt para formatar contadores sem perda de precisão. Pesquisa e indicadores referem-se à página consultada.

**Validação visual:** oito interfaces, quatro UP e quatro DOWN. `ether1` estava classificada como WAN principal com comentário MODEM VIVO e alertas habilitados; bridge-LAN, loopback e wg-ubuntu estavam UP. Portas Ethernet sem conexão apareceram DOWN e com contadores iguais a zero. Não interpretamos DOWN de uma porta sem uso como queda de internet.

## 5. Monitoramento WAN

Criamos o hook compartilhado de páginas de rede e os componentes de card/painel WAN. Integramos `GET /monitoring/equipments/:id/links`.

Cada WAN classificada recebe um card independente, com download, upload, latência média, perda de pacotes, pacotes enviados/recebidos/perdidos, contadores acumulados, estado operacional e horários. A consulta é paginada em dez links. Taxas usam bits por segundo com unidades decimais; contadores usam unidades binárias. A atualização do frontend não realiza um teste de velocidade.

**Validação visual:** MODEM VIVO (ether1), UP, 1,73 Kbps RX, 3,34 Kbps TX, 4,66 ms de latência, 0% de perda, 6/6 pacotes recebidos. RX acumulado 85,29 MiB e TX acumulado 152,62 MiB.

O aviso de caminho não homologado foi mantido. O ambiente residencial dispõe de uma WAN; ainda não validamos o isolamento de sondagens em ambiente com múltiplos provedores. Não alteramos cabos, roteamento ou firewall para esta etapa do frontend.

## 6. Monitoramento WireGuard

Reutilizamos o hook de rede e os formatadores. Acrescentamos `GET /monitoring/equipments/:id/wireguard`, cards de peer, badge de estado e aba própria. O painel apresenta nome/interface, taxas, idade e horário do handshake, estado, RX/TX acumulado, endpoints, keepalive e allowed addresses. Pesquisa por dados do peer é feita na página de dez registros.

**Validação visual:** peer1 na interface wg-ubuntu, estado Ativo, 2,86 Kbps de download, 6,56 Kbps de upload, idade de handshake 1min 26s, keepalive 25s, RX 64,6 MiB e TX 172,18 MiB. Duas capturas mostraram a alteração da idade e do horário de observação. Os campos de rede apareceram corretamente, sem solicitar chaves privadas.

O estado é informado pelo backend; handshake antigo não comprova indisponibilidade. Incidentes específicos de peers e testes ponta a ponta permanecem fora deste marco.

## 7. Gráficos históricos interativos

Instalamos Recharts 3 e `react-is` 19. Para reduzir a edição manual de vários arquivos, utilizamos o instalador `instalar-historico.py`, com modo de conferência e aplicação local. Acrescentamos `GET /monitoring/equipments/:id/metrics`, utilitário de períodos e estatísticas, hook de histórico e componentes de gráfico/painel.

O histórico oferece recursos (CPU, RAM, disco, uptime), WAN (taxas, latência, perda) e WireGuard (taxas e idade do handshake). Períodos 1h/6h usam amostras brutas; 24h/7d, resolução de cinco minutos; 30d/90d/365d, resolução horária. Os intervalos consolidados são alinhados e terminam no último bucket completo. As consultas são sob demanda, uma métrica por vez.

Implementamos tooltips, estatísticas por período, médias ponderadas e linhas opcionais de mínimo/máximo. A visualização preserva lacunas e timestamps reais. A capacidade de consultar 365 dias não implica que já haja um ano de observações armazenadas.

**Validação visual nas capturas de 24 horas:**

| Métrica | Pontos | Amostras | Mínimo | Média ponderada | Máximo |
|---|---:|---:|---:|---:|---:|
| CPU | 288 | 2.522 | 0% | 6,04% | 34% |
| Latência WAN | 288 | 2.519 | 3,72 ms | 5,4 ms | 22,4 ms |

O desenvolvedor confirmou o resultado das diferentes abas e gráficos. Os máximos observados podem ficar acima das médias de cada bucket, justamente o motivo de oferecer visualização de extremos.

## 8. Central de incidentes

Utilizamos `instalar-central-incidentes.py` para integrar `GET /monitoring/events` e criar a central global, acessível pelo overview e por equipamento. A tela passou a apresentar totais filtrados, incidentes abertos/críticos/resolvidos, filtros de equipamento, período, estado, severidade e tipo, paginação e detalhes das observações.

O backend calcula o tempo decorrido e abre/resolve incidentes automaticamente. A aplicação não encerra incidentes manualmente e não calcula SLA. O período inclui eventos sobrepostos à janela; a duração refere-se ao incidente completo.

**Validação:** o desenvolvedor relatou que realizou reboot do MikroTik e o incidente foi registrado normalmente. Na captura, a central apresentava um incidente crítico resolvido de equipamento inacessível, nenhum aberto e duração de 55 segundos. Isso demonstra a apresentação do histórico real; não foi medido independentemente o tempo físico de indisponibilidade nem a correspondência exata entre o reboot e aquele registro da captura.

## 9. Configurações de monitoramento

O instalador `instalar-configuracoes-monitoramento.py` integrou os três endpoints restantes: leitura e atualização de settings e PATCH de classificação/alertas de interfaces. Criamos um serviço de escrita específico no Main, componentes de configuração, validações e tratamento de status HTTP via envelope IPC.

A configuração geral permite habilitar/desabilitar monitoramento, editar usuário REST e porta HTTPS e cadastrar/substituir senha. Omitir a senha preserva a credencial anterior; a senha existente não é devolvida pelo servidor. O frontend limpa o campo após tentativa de gravação, não realiza polling do formulário e informa conflitos 409. Em caso de escrita incerta, requer recarregamento antes de nova tentativa.

A classificação das interfaces e alertas é editada individualmente, sem modificar o RouterOS. O backend protege a escrita com bloqueios e auditoria transacional. Uma comparação anterior à gravação reduz o risco de sobrescrever mudanças de outro técnico, mas ainda não há versão atômica de configuração.

### Decisão registrada

Os intervalos de coleta permanecerão somente leitura no Desktop. O usuário confirmou explicitamente essa decisão para evitar crescimento descontrolado do banco e carga excessiva da VPS. Os intervalos padrão são 30 segundos para recursos, interfaces e WAN e 60 segundos para WireGuard; ajustes serão administrativos no servidor.

**Validação:** a tela de classificação foi exibida com os dados reais das interfaces; o desenvolvedor aprovou a etapa. Não há registro isolado de todos os payloads de escrita executados no Desktop; as validações de configuração no backend haviam sido aprovadas anteriormente. O ciclo de monitoramento passou a ter os dez endpoints integrados.

## 10. Dashboard geral

O instalador `instalar-dashboard.py` substituiu o Dashboard estático inicial, preservando backup fora do repositório. Criamos os componentes de infraestrutura e incidentes, o hook de consultas independentes e o utilitário de validação/cálculo de indicadores.

A página exibe equipamentos cadastrados, online/offline, incidentes ativos, distribuição dos oito estados, equipamentos que exigem atenção e cinco incidentes ativos/recentes, com atalhos para Equipamentos, Monitoramento e Central de incidentes. Usa três consultas periódicas: overview e duas consultas de incidentes. Não realiza uma requisição por MikroTik nem coleta diretamente do roteador.

**Validação visual:** total de um equipamento, um online, nenhum offline, nenhum incidente ativo, rosca de 100% online, nenhum equipamento em estados de atenção e um incidente recente. O indicador representa a proporção no momento da consulta, não disponibilidade histórica.

## 11. Reorganização arquitetural do Desktop

Após a conclusão das onze etapas funcionais, reorganizamos a árvore para facilitar manutenção. O Main passou a concentrar domínios em `modules` e transporte em `shared/http`; o Renderer passou a reunir funcionalidades em `features`, layout em `layouts` e elementos compartilhados em `shared`.

Monitoramento foi dividido em páginas, overview, recursos, interfaces, WAN, WireGuard, histórico, incidentes, configuração e compartilhados. Os pontos de entrada, assets e arquivos de configuração permaneceram no lugar. Preservamos rotas, contratos REST, canais IPC e personalizações locais, inclusive Minha VPS e Terminal.

O script `reorganizar-desktop.cjs` realizou o planejamento e recalculou referências com parser JS/JSX, em vez de substituição global de strings. Primeiro foi executado com `--check`, sem alterar arquivos; depois com `--apply`. O relatório registrou:

| Verificação | Resultado |
|---|---:|
| Arquivos JS/JSX examinados | 65 |
| Arquivos movimentados | 58 |
| Arquivos com imports ajustados | 41 |
| Referências locais verificadas | 113 |
| Imports recalculados | 109 |
| Arquivos JS/JSX sem alteração | 4 |

O backup foi criado fora do Git. A execução não alterou a VPS nem criou commits. Em seguida, `npm run dev` compilou Main Process (15 módulos) e preload (2 módulos) e iniciou o servidor do renderer e o Electron sem erros reportados. O desenvolvedor confirmou todas as funcionalidades e os oito itens do checklist de regressão (login, Dashboard, equipamentos, conexões/WinBox, monitoramento, gráficos, incidentes, Minha VPS/Terminal).

A saída do build de produção após a reorganização ainda não constava no registro disponível durante a elaboração do diário. O comando `npm run build` deverá ser a última verificação antes do commit.

## 12. Encerramento e documentação

Foram preparados um README em português, a documentação de arquitetura do Desktop e o guia de integração dos dez endpoints, além deste diário. Documentos anteriores são preservados.

### Estado de versionamento ao preparar o encerramento

- Desktop: base publicada `32f3c4d` na branch `feature/winbox-auto-connect`; implementação e reorganização locais ainda a publicar.
- Backend: `c115f2f` em `main`, com arquitetura reorganizada, 254 testes automatizados aprovados e 19 rotas de aplicação verificadas.
- Commit/push do Desktop: a executar após conferir build, diff e arquivos a versionar. O diário não declara a publicação concluída antecipadamente.

A integração foi validada funcionalmente em laboratório pelo desenvolvedor. A revisão integral de segurança do Desktop, testes automatizados próprios do frontend, empacotamento, homologação multi-WAN, SLA, notificações Telegram e escalabilidade permanecem pendentes. Não confundir os 254 testes do backend com testes do frontend.

**Marco concluído no escopo funcional: Monitoring v1 — onze etapas de frontend implementadas, dez endpoints integrados e arquitetura reorganizada.**
