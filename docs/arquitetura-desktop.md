# Arquitetura do MikroTik Manager Desktop

**Data:** 07/12/2026  
**Marco:** Monitoring v1 — reorganização modular validada em laboratório.
**Complemento:** 08/12/2026 — Minha VPS, sincronização e Terminal híbrido (seção 9).

## 1. Princípios

A aplicação separa os três processos do Electron e agrupa o código por domínio no Main Process e por funcionalidade no Renderer. Arquivos específicos permanecem próximos das telas que os utilizam; código efetivamente compartilhado reside em `shared`. A reorganização é estrutural: não altera o contrato HTTP, os canais IPC, as rotas, a paleta visual ou as regras de monitoramento.

O projeto conserva os pontos de entrada `src/main/index.js`, `src/preload/index.js`, `src/renderer/index.html`, `src/renderer/src/main.jsx` e `App.jsx`. Não foi necessário mudar a configuração do Electron Vite, os assets nem adicionar aliases novos.

## 2. Estrutura efetivamente aplicada

A árvore abaixo foi reconstruída a partir do mapeamento do reorganizador executado no notebook em 07/12/2026. Arquivos históricos de documentação e arquivos de build/configuração na raiz não foram movidos.

```text
src/
├── main/
│   ├── modules/
│   │   ├── auth/
│   │   │   ├── authHandlers.js
│   │   │   └── authSessionService.js
│   │   ├── connectivity/
│   │   │   ├── connectivityHandlers.js
│   │   │   └── connectivityService.js
│   │   ├── equipments/
│   │   │   └── equipmentHandlers.js
│   │   ├── monitoring/
│   │   │   ├── monitoringApiService.js
│   │   │   ├── monitoringConfigApiService.js
│   │   │   └── monitoringHandlers.js
│   │   └── winbox/
│   │       ├── winboxHandlers.js
│   │       └── winboxService.js
│   ├── shared/
│   │   └── http/
│   │       ├── apiClient.js
│   │       └── authenticatedApiClient.js
│   └── index.js
├── preload/
│   └── index.js
└── renderer/
    ├── src/
    │   ├── assets/
    │   │   ├── base.css
    │   │   ├── electron.svg
    │   │   ├── login-wallpaper.png
    │   │   ├── main.css
    │   │   └── wavy-lines.svg
    │   ├── features/
    │   │   ├── auth/
    │   │   │   └── pages/
    │   │   │       └── Login.jsx
    │   │   ├── connectivity/
    │   │   │   └── pages/
    │   │   │       └── Conexoes.jsx
    │   │   ├── dashboard/
    │   │   │   ├── components/
    │   │   │   │   ├── DashboardIncidents.jsx
    │   │   │   │   └── DashboardInfrastructure.jsx
    │   │   │   ├── hooks/
    │   │   │   │   └── useDashboardMonitoring.js
    │   │   │   ├── pages/
    │   │   │   │   └── Dashboard.jsx
    │   │   │   └── utils/
    │   │   │       └── dashboardMonitoring.js
    │   │   ├── equipments/
    │   │   │   ├── components/
    │   │   │   │   └── EquipmentSection.jsx
    │   │   │   ├── pages/
    │   │   │   │   └── Equipamentos.jsx
    │   │   │   └── services/
    │   │   │       └── equipmentService.js
    │   │   └── monitoring/
    │   │       ├── configuration/
    │   │       │   ├── MonitoringConfigUI.jsx
    │   │       │   ├── monitoringConfiguration.js
    │   │       │   ├── MonitoringInterfaceConfiguration.jsx
    │   │       │   ├── MonitoringSettingsForm.jsx
    │   │       │   └── MonitoringSettingsPanel.jsx
    │   │       ├── history/
    │   │       │   ├── monitoringHistory.js
    │   │       │   ├── MonitoringHistoryChart.jsx
    │   │       │   ├── MonitoringHistoryPanel.jsx
    │   │       │   └── useMonitoringHistory.js
    │   │       ├── incidents/
    │   │       │   ├── CentralIncidentes.jsx
    │   │       │   ├── monitoringEvents.js
    │   │       │   ├── MonitoringIncidentCard.jsx
    │   │       │   └── useMonitoringEvents.js
    │   │       ├── interfaces/
    │   │       │   ├── MonitoringInterfacesPanel.jsx
    │   │       │   └── useMonitoringInterfaces.js
    │   │       ├── overview/
    │   │       │   ├── MonitoringEquipmentCard.jsx
    │   │       │   └── useMonitoringOverview.js
    │   │       ├── pages/
    │   │       │   ├── Monitoramento.jsx
    │   │       │   └── MonitoramentoDetalhes.jsx
    │   │       ├── resources/
    │   │       │   ├── MonitoringResourceCard.jsx
    │   │       │   └── useMonitoringEquipment.js
    │   │       ├── shared/
    │   │       │   ├── components/
    │   │       │   │   ├── InterfaceStatusBadge.jsx
    │   │       │   │   └── MonitoringStatusBadge.jsx
    │   │       │   ├── hooks/
    │   │       │   │   └── useMonitoringNetworkPage.js
    │   │       │   ├── services/
    │   │       │   │   └── monitoringService.js
    │   │       │   └── utils/
    │   │       │       └── monitoringFormatters.js
    │   │       ├── wan/
    │   │       │   ├── MonitoringWanCard.jsx
    │   │       │   └── MonitoringWanPanel.jsx
    │   │       └── wireguard/
    │   │           ├── MonitoringWireGuardCard.jsx
    │   │           ├── MonitoringWireGuardPanel.jsx
    │   │           └── WireGuardStatusBadge.jsx
    │   ├── layouts/
    │   │   ├── MainLayout.jsx
    │   │   └── Sidebar.jsx
    │   ├── shared/
    │   │   ├── components/
    │   │   │   ├── Header.jsx
    │   │   │   ├── StatCard.jsx
    │   │   │   └── Versions.jsx
    │   │   └── pages/
    │   │       └── PlaceholderPage.jsx
    │   ├── App.jsx
    │   └── main.jsx
    └── index.html
```

## 3. Main Process

| Módulo | Responsabilidade |
|---|---|
| `modules/auth` | Handlers de login, restauração, consulta do usuário e logout; armazenamento e renovação da sessão em `authSessionService.js`. |
| `modules/equipments` | Handlers de CRUD de equipamentos via API. |
| `modules/connectivity` | Verificação de ping e porta TCP a partir da estação do técnico. |
| `modules/monitoring` | Handlers IPC, cliente de leitura e cliente de configuração do monitoramento. |
| `modules/winbox` | Abertura automatizada do WinBox e comunicação de fechamento. |
| `shared/http` | `apiClient.js` para o transporte e `authenticatedApiClient.js` para inclusão de access token e renovação da sessão. |

O `index.js` inicializa o Electron, registra os handlers e cria a janela. O cliente autenticado centraliza o tratamento de HTTP 401: o código-base publicado compartilha a renovação para requisições que falharam usando o mesmo token e repete a requisição uma única vez após renovar. Não se deve criar um cliente HTTP independente em cada componente React.

## 4. Preload e fronteira de processos

`src/preload/index.js` expõe a API do aplicativo em `window.api`, com namespaces `auth`, `equipment`, `connectivity`, `winbox`, `monitoring`, `vps` e `terminal`. A comunicação utiliza canais IPC nomeados e argumentos de domínio, não URLs fornecidas arbitrariamente pelo renderer. O preload não deve concentrar regras de negócio ou abrir acesso genérico a processos, filesystem ou rede.

Fluxo de leitura:

```mermaid
sequenceDiagram
    participant R as Página React / hook
    participant S as monitoringService
    participant P as Preload (window.api.monitoring)
    participant H as monitoringHandlers
    participant C as Cliente HTTP autenticado
    participant A as API REST
    R->>S: getEquipment(id)
    S->>P: getEquipment(id)
    P->>H: monitoring:equipment
    H->>C: GET /monitoring/equipments/:id
    C->>A: HTTPS + Bearer token
    A-->>C: JSON autorizado
    C-->>H: resposta
    H-->>P: resultado IPC
    P-->>S: Promise
    S-->>R: estado visual
```

O fluxo de configuração usa `monitoringConfigApiService.js` para validar payloads de escrita. Os três handlers de configuração retornam um envelope explícito `{ ok, data }` ou `{ ok: false, statusCode }`, para transportar o estado HTTP sem depender de propriedades de `Error` que podem se perder na serialização do IPC. O renderer transforma o envelope em resultado ou erro de domínio.

## 5. Renderer

### 5.1. Composição e elementos globais

`App.jsx` é responsável pelo estado de autenticação e composição do HashRouter. Rotas protegidas são organizadas sob `MainLayout.jsx`. `Sidebar.jsx` pertence ao layout; `Header.jsx` e `StatCard.jsx` são compartilhados entre funcionalidades. `PlaceholderPage.jsx` mantém páginas ainda não implementadas. `Versions.jsx` foi preservado em componentes compartilhados; sua movimentação não implica que esteja ativo na interface.

| Rota lógica | Página |
|---|---|
| `/login` | Login |
| `/` | Dashboard |
| `/equipamentos` | Equipamentos |
| `/conexoes` | Conexões |
| `/monitoramento` | Overview |
| `/monitoramento/:id` | Detalhes e abas do equipamento |
| `/monitoramento/incidentes` | Central global, com `?equipment_id=...` opcional |
| `/vps` | Minha VPS |
| `/terminal` | Terminal híbrido, mantido no layout autenticado |

No HashRouter essas rotas aparecem depois de `#` na URL. A implementação de Minha VPS e Terminal é detalhada na seção 9.

### 5.2. Funcionalidades

- `features/auth`: página de login, assets permanecem em `assets`.
- `features/equipments`: página, seção de equipamentos e serviço renderer de CRUD.
- `features/connectivity`: página de conectividade local e integração via preload.
- `features/dashboard`: página container, dois módulos de apresentação, hook de consultas e utilitário de cálculo/validação.
- `features/monitoring`: domínio subdividido de acordo com a tabela a seguir.

| Submódulo de monitoring | Responsabilidade |
|---|---|
| `pages` | Overview e composição de detalhes com seis abas. |
| `overview` | Cards de equipamentos e hook de overview paginado. |
| `resources` | Indicadores CPU, RAM, disco, uptime e consulta individual. |
| `interfaces` | Inventário, pesquisa, paginação, erros e estado operacional. |
| `wan` | Cards de WAN, taxas, sondagens e contadores acumulados. |
| `wireguard` | Cards de peers, estado de handshake e configuração observada. |
| `history` | Séries Recharts, seleção de período/escopo, hook e cálculos. |
| `incidents` | Central global, cards, filtros, períodos e atualização. |
| `configuration` | Formulários, classificação, alertas, validação e mensagens de erro. |
| `shared` | Badges, hook de rede reutilizável, serviço IPC e formatadores. |

### 5.3. Consultas e estado visual

O overview, os detalhes, as interfaces, as redes, os incidentes e o Dashboard utilizam atualizações periódicas, normalmente 30 segundos após a conclusão da consulta; overview, detalhes de recursos e resumo do Dashboard foram reduzidos para 5 segundos na etapa de sincronização. Os hooks usam controle de ciclo de vida para evitar sobreposição no mesmo ciclo e ignorar respostas de componentes desmontados ou de seleções anteriores. A página de detalhes continua consultando a identificação/estado do equipamento quando uma aba de rede está aberta. Painéis condicionais evitam manter todas as abas de rede consultando ao mesmo tempo.

A aba Histórico consulta a métrica escolhida sob demanda; não refaz automaticamente séries extensas em todo ciclo de polling. Seus limites de tempo são derivados do horário de referência da API. O formulário de configurações não é atualizado automaticamente durante a edição. O Dashboard usa três consultas independentes: overview, incidentes abertos e incidentes recentes.

Não confundir intervalo de atualização da interface com intervalo de coleta no servidor. Uma consulta pode devolver a mesma observação e isso é esperado. Falhas de consulta não devem ser transformadas em zeros ou em confirmações de recuperação. Indicadores guardados em memória devem ser apresentados como último estado conhecido, ou ocultados, conforme a tela.

### 5.4. Tipos e formatação

Identificadores BIGINT do PostgreSQL e contadores acumulados de interfaces/peers são tratados como strings. Os formatadores utilizam `BigInt` para preservar a precisão dos contadores e unidades binárias (KiB, MiB, GiB); taxas usam unidades decimais em bits por segundo (bps, Kbps, Mbps). Timestamps históricos são enviados em UTC e apresentados ao usuário no formato local pt-BR. Zero é um valor legítimo, enquanto `null`/ausência é indisponibilidade. `fresh` é calculado pelo backend em relação ao horário da consulta, não uma garantia permanente de atualidade.

## 6. Convenções para evoluir o projeto

1. Identifique o domínio antes de criar um arquivo. Evite recriar as antigas pastas genéricas globais `components`, `hooks`, `services` e `utils` para código específico de uma feature.
2. Novas operações REST devem ser implementadas no módulo Main correspondente, com validação, cliente HTTP autenticado, handler IPC específico, método no preload e serviço renderer.
3. Preserve IDs e contadores no formato de origem. Não converta BIGINT para `Number` antes de verificar a precisão.
4. Separe componentes de apresentação, efeitos de consulta e cálculos puros. Mantenha o backend como fonte das regras de incidentes, persistência e permissões.
5. Reutilize componentes e hooks existentes quando a responsabilidade realmente for compartilhada. Evite abstrações prematuras.
6. Ao mover arquivos, ajuste imports, reexports, referências a assets e eventuais imports dinâmicos. Execute build e verificação visual das rotas afetadas.
7. Não altere API, migrations e Desktop no mesmo commit sem necessidade; os repositórios são independentes.

## 7. Segurança: controles existentes e revisão pendente

O código-base publicado utiliza `safeStorage` para a sessão persistida em `userData`, tokens gerenciados pelo Main e chamadas autenticadas. O backend centraliza credenciais dos equipamentos e auditoria. A leitura das configurações de monitoramento não devolve material criptográfico. Novas senhas passam pelo formulário em memória e são enviadas somente no salvamento explícito; nunca devem ser registradas em logs.

Ainda é necessária uma revisão do código local completo após a publicação. Em particular: confirmar isolamento de contexto, configuração de sandbox (o `index.js` anterior continha `sandbox: false`), escopo do `window.electron` exposto pelo preload, validação de origens/argumentos IPC, política de navegação externa, backend de criptografia efetivo do `safeStorage` no Linux (não assumir segurança em caso de `basic_text`), dependências e risco de credenciais passadas como argumentos ao WinBox. O módulo de monitoramento não resolve automaticamente esses riscos anteriores.

Configurações de monitoramento possuem advisory locks e auditoria transacional no backend. O frontend verifica configurações antes de gravar, mas não possui controle atômico de versão/ETag; outra edição pode ocorrer entre a leitura e a gravação.

## 8. Evidência da reorganização

Em 07/12/2026 o reorganizador analisou 65 arquivos JS/JSX, moveu 58, ajustou imports em 41 arquivos, recalculou 109 imports e verificou 113 referências locais. Criou backup fora do repositório, preservou Git e VPS, e concluiu a reorganização. O Main Process (15 módulos transformados) e o preload (2 módulos transformados) compilaram no modo dev; o servidor Vite iniciou e o usuário confirmou que o aplicativo e todos os itens do checklist funcionavam. Não há saída de build de produção pós-reorganização anexada neste registro.

Referências: relatório local de reorganização e validação de 07/12/2026, histórico do desenvolvimento no projeto, scripts de implementação das últimas telas, Desktop publicado em `32f3c4da04231fb4e8916efc4c3df6840cb651bf` (base anterior à etapa), backend em `c115f2f4d6cdf4b1da2e0fd91bd045aa41be69cf`. As alterações locais são documentadas com base nesses registros, não em uma auditoria independente do código final.

## 9. Evolução da arquitetura — Minha VPS e Terminal (08/12/2026)

A árvore da seção 2 é o registro histórico da reorganização. Os acréscimos
efetivos nesta revisão são:

```text
src/
├── main/modules/
│   ├── vps/
│   │   ├── vpsApiService.js
│   │   └── vpsHandlers.js
│   └── terminal/
│       ├── diagnosticResolver.mjs
│       ├── shellResolver.mjs
│       ├── sshResolver.mjs
│       ├── terminalHandlers.js
│       └── terminalSessionManager.mjs
├── shared/
│   ├── terminalDiagnostics.mjs
│   └── terminalLimits.mjs
└── renderer/src/features/
    ├── vps/
    │   ├── components/ (VpsLiveChart, VpsNetwork, VpsResourceCard, VpsServices)
    │   ├── hooks/useVpsStatus.js
    │   ├── pages/MinhaVps.jsx
    │   ├── services/ (vpsService.js, vpsStatusResponse.mjs)
    │   └── utils/vpsMetrics.mjs
    └── terminal/
        ├── components/ (MkmConsole, QuickDiagnostics, SshConnectionPanel,
        │                 TerminalEmulator, TerminalTabs)
        ├── pages/Terminal.jsx
        └── utils/ (mkmCommands.mjs, terminalState.mjs)
tests/
├── terminal/ (diagnostics, mkm, ssh, terminal)
└── vps/vpsMetrics.test.mjs
```

Main: registro da janela e dos canais terminal:create/write/resize/ack/close,
checagem de origem/frame e autorização após login/restauração; revogação
por logout, navegação de documento ou destruição da janela. Inicializações
pendentes são canceladas; processos PTY usam executáveis e argumentos
definidos pelos resolvers no Main. Controle de fluxo limita saída pendente
e o emulador mantém scrollback de 3000 linhas. A CLI é lógica no Renderer,
não um processo; usa apenas comandos definidos e IPC existente. Não é
uma nova fronteira de segurança. Sessões locais têm poderes do usuário.

MainLayout mantém a página Terminal montada e oculta quando fora da rota.
Cada emulador mantém seu próprio PTY; resize/foco só quando visível.
A CLI mantém histórico e saída limitados na memória. Logout/reload
encerram sessões; não se garante término de processos desacoplados.

Minha VPS: envelope IPC tratado em vpsStatusResponse.mjs, compartilhado
com MKM. Mantém statusCode 401/403/429 para o hook. Não há novo endpoint
da CLI, alteração de esquema ou mudança de autorização. Handshake WG
usa formatDuration existente para preservar a string BIGINT da API,
sem conversão imprecisa; valores obsoletos e ausentes ficam ocultos.

Os testes de funções puras e PTYs simulados são executados por npm test.
Não equivalem a testes de UI ou auditoria de segurança completa.
Ver [Terminal](terminal-integrado.md), [Minha VPS](integracao-minha-vps.md)
e [sincronização](sincronizacao-monitoramento.md).
