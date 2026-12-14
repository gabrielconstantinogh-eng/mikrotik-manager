# MikroTik Manager

Aplicação desktop para gerenciamento e monitoramento centralizado de equipamentos MikroTik. Desenvolvida com Electron e React, integra a operação dos técnicos a uma API REST autenticada, hospedada em uma VPS Ubuntu com PostgreSQL.

**Marco estável (13/12/2026) — Etapa 11:** ambiente principal implantado e homologado em Linux Mint e RouterOS 7.22.2. Desktop `6c86d52`, API `a9782b2`, PostgreSQL migrations 001–038. Não corresponde a lançamento comercial ou homologação multiplataforma.

## Visão geral

O projeto nasceu para facilitar o cadastro de roteadores, a verificação de conectividade e a abertura automatizada do WinBox. A persistência anteriormente local em SQLite foi substituída pela API centralizada, permitindo que diferentes estações de trabalho utilizem os mesmos registros. A evolução acrescentou a coleta autônoma de métricas, o histórico de incidentes e uma interface completa de monitoramento.

### Funcionalidades

| Área | Funcionalidades |
|---|---|
| Autenticação | Login, restauração da sessão, renovação de tokens e logout. |
| Equipamentos | Inventário, edição de metadados, favoritos e provisionamento/desprovisionamento controlados; provisionamento real homologado no principal. |
| Conexões | Acesso WinBox e SSH gerenciado no ambiente principal; estado do monitoramento da VPS. Legado direto separado, sem login automático. |
| Dashboard | Indicadores globais, distribuição de estados, equipamentos que exigem atenção, incidentes ativos e recentes. |
| Monitoramento | Overview paginado, pesquisa na página, detalhes individuais e atualização periódica. |
| Recursos | CPU, memória RAM, armazenamento e uptime. |
| Interfaces | Inventário, tipos, comentários, estados operacionais, classificação, RX/TX acumulado, erros e alertas. |
| Links WAN | Taxas RX/TX, latência, perda de pacotes, sondagens e contadores acumulados. |
| WireGuard | Peers, endpoints, allowed addresses, keepalive, handshakes e tráfego. |
| Histórico | Gráficos interativos, filtros de métrica, período e escopo; média ponderada, mínimos e máximos. |
| Incidentes | Filtros globais, severidade, estado, duração e navegação para o equipamento afetado. |
| Configuração | Habilitação do monitoramento, usuário e senha REST, porta HTTPS, classificação das interfaces e alertas. |
| Minha VPS | CPU, RAM, disco, banco, uptime, interfaces e estado dos serviços; gráficos em memória. |
| Terminal | Shell local, seis abas persistentes durante navegação, sete diagnósticos rápidos, SSH de equipamentos cadastrados e MKM CLI com 15 comandos. |

Configurações gerais, notificações e distribuição comercial permanecem pendentes.

## Arquitetura

```mermaid
flowchart TD
    R[React Renderer] -->|window.api| P[Electron Preload]
    P -->|IPC| M[Electron Main]
    M -->|HTTPS / JWT| N[Nginx na VPS]
    N --> A[API Fastify]
    A --> DB[(PostgreSQL)]
    ME[Monitoring Engine] --> DB
    ME -->|RouterOS REST HTTPS via WireGuard| MT[MikroTiks]
    RE[Retention Engine] --> DB
    M -->|Legado: acesso direto fora do lab| MT
    M --> W[WinBox local]
    M --> PTY[Node-PTY: shell, diagnóstico, OpenSSH]
    W --> L[Listener loopback temporário]
    PTY --> L
    L -->|Gateway: stream autenticado| A
    A -->|Socket Unix| B[Broker isolado + guard]
    B -->|WireGuard: TCP 8291 ou 22| MT
```

O Desktop não acessa diretamente o PostgreSQL. O motor de monitoramento é executado na VPS, portanto a coleta não depende de o aplicativo estar aberto. No legado, Conexões verifica a perspectiva da estação; para gerenciados exibe a última observação da VPS (não é teste de porta nem autorização). A API decide a emissão do ticket e o broker revalida o acesso. As conexões administrativas e a coleta REST são independentes.

- **Desktop:** Electron, React, Electron Vite, React Router (HashRouter), Tailwind CSS, Lucide React, Recharts, Xterm.js, FitAddon, Node-PTY e JavaScript.
- **Servidor:** Node.js, Fastify, PostgreSQL, Nginx, systemd e integração RouterOS REST HTTPS.
- **Rede:** WireGuard em arquitetura hub-and-spoke e RouterOS 7 (ambiente atual acima da versão 7.20).

## Estrutura do projeto

```text
src/
├── main/                    # Processo principal do Electron
│   ├── index.js
│   ├── modules/             # auth, equipments, connectivity, monitoring, winbox, vps, terminal
│   └── shared/http/         # cliente HTTP e cliente autenticado
├── shared/                  # limites e catálogo de diagnósticos do terminal
├── preload/index.js         # ponte IPC para o renderer
└── renderer/
    ├── index.html
    └── src/
        ├── App.jsx          # autenticação e composição de rotas
        ├── main.jsx         # entrada do React
        ├── assets/          # estilos e imagens
        ├── layouts/         # MainLayout e Sidebar
        ├── shared/          # componentes e páginas compartilhadas
        └── features/        # auth, dashboard, equipments, connectivity, monitoring, vps, terminal
```

O módulo `features/monitoring` é subdividido em `pages`, `overview`, `resources`, `interfaces`, `wan`, `wireguard`, `history`, `incidents`, `configuration` e `shared`. Consulte [Arquitetura do Desktop](docs/arquitetura-desktop.md) para a estrutura detalhada e convenções de manutenção.

## Desenvolvimento local

Pré-requisitos: Node.js e npm compatíveis com as dependências do `package.json`, ambiente gráfico para Electron, acesso HTTPS à API e conta autorizada. O ambiente validado é Linux Mint. Para conectividade direta e abertura do WinBox, a estação precisa de acesso à rede dos MikroTiks (VPN) e do executável WinBox configurado conforme o serviço local.

```bash
npm ci
npm test
npm run dev:primary
```

O Node-PTY é nativo. No Linux, se necessário, instale `build-essential` e `python3` e execute `npx electron-rebuild -f -w node-pty`. Diagnósticos usam ferramentas do sistema (ping, traceroute, nslookup, nc, ip e wg) e o cliente OpenSSH. Ferramentas opcionais no Mint: `sudo apt install traceroute dnsutils netcat-openbsd wireguard-tools openssh-client`. Não execute o Electron como root.

Para compilar os três processos do Electron (etapa de empacotamento posterior, não exigida no desenvolvimento atual):

```bash
npm run build
```

Outros comandos existentes:

```bash
npm run lint
npm run format
npm run build:unpack
npm run build:linux
```

Os comandos de empacotamento para Windows e macOS também existem no `package.json`, mas a distribuição multiplataforma, o caminho portátil do WinBox e o instalador final ainda não foram homologados. `npm run format` modifica arquivos; execute apenas quando desejar aplicar formatação e revisar seu diff.

A URL da API é mantida no cliente HTTP do Main Process (`src/main/shared/http/apiClient.js`). Não coloque tokens, senhas, chaves privadas ou arquivos de sessão no repositório. Não desabilite a validação TLS para contornar problemas de conectividade.

## Ambiente principal — execução de desenvolvimento

`npm run dev:primary` seleciona a API principal e habilita explicitamente provisionamento, WinBox e SSH gerenciados. O comando padrão `npm run dev` permanece disponível com seu comportamento original. O modo principal equivale a:

```bash
MKM_API_ENV=production MKM_PROVISIONING_PRIMARY=1 MKM_GATEWAY_NATIVE_PRIMARY=1 MKM_GATEWAY_SSH_PRIMARY=1 electron-vite dev
```

Não é necessário build para trabalhar rumo ao MVP. Para equipamentos gerenciados, os fluxos administrativos passam pelo gateway central; o acesso direto legado permanece distinto e pode depender da VPN da estação. Não desabilitar TLS, não usar senha humana salva no cadastro e não aceitar mudança de chave SSH automaticamente.

## Etapa 11 — estabilização e evidências

| Marco | Resultado |
|---|---|
| Desktop `6c86d52a6ef437e039339968dc867cfe8d93958a` | 100 testes aprovados, sem falhas |
| API `a9782b2a9181cf9859fd0d3ded021843d2b7c0dc` | 539/547 aprovados, 8 opt-in não executados, sem falhas |
| PostgreSQL | 38 migrations; privilégios temporários da ativação removidos |
| Ambiente principal | hub isolado, runtime versionado, systemd persistente |
| Provisionamento real | LAB-MIKROTIK, reserva 1, inventário 4; coleta, WinBox e SSH homologados |
| Renovação TLS | novo certificado confirmado independentemente em 13/12/2026; antigo revogado logicamente |
| Pós-renovação | 5/5 verificações aprovadas |
| Pós-promoção final | 7/7: login, inventário, online, coleta, histórico, WinBox e SSH |

A renovação antecipada foi autorizada por DBA para um certificado específico. Uma configuração ausente da chave AES do verificador foi corrigida; o job retomou sem recriar CSR nem flexibilizar TLS. A janela natural de 30 dias foi validada em SQL, não observada no vencimento natural. A recuperação após reboot foi comprovada na release anterior; a última promoção não exigiu novo reboot.

A atualização de dependências Desktop preservou compatibilidade e removeu a vulnerabilidade crítica de cross-spawn. Última auditoria registrada: 12 vulnerabilidades (11 moderadas, 1 alta, nenhuma crítica), zero em npm audit --omit=dev. Isso não comprova segurança do Electron em desenvolvimento ou do artefato distribuído. Não executar npm audit fix --force indiscriminadamente; revisar tar, electron-builder, glob/minimatch e avisos de instalação de módulos nativos antes de distribuir. Node-PTY reconstruído e modo dev homologado no Linux Mint. Avisos de ESLint e tipo de módulo permanecem.

O código da aplicação permanece no commit homologado; commits de documentação não exigem nova implantação. Consulte o [README da API](https://github.com/gabrielconstantinogh-eng/mikrotik-manager-api) para operação, backups, matriz de autoridade, configuração do verificador e histórico.

## Monitoramento e dados históricos

O Monitoring Engine consulta os equipamentos cadastrados conforme as configurações administradas no servidor. Os intervalos padrão para novos cadastros são 60 segundos para recursos e WireGuard e 30 segundos para interfaces e WAN; configurações existentes podem diferir. A disponibilidade possui alvo de 10 segundos. A periodicidade observada pode ser maior em função da duração das coletas, do agendamento ou de falhas. Os intervalos são somente leitura no Desktop por decisão arquitetural: alterar indiscriminadamente a frequência de coleta pode comprometer a capacidade do banco e da VPS.

| Resolução | Retenção padrão | Períodos oferecidos no Desktop |
|---|---:|---|
| Bruta | 2 dias | 1h e 6h |
| 5 minutos | 30 dias | 24h e 7d |
| 1 hora | 365 dias | 30d, 90d e 365d |

A resolução e a duração máxima de cada consulta também são validadas pela API. O histórico não inventa amostras antes do início do monitoramento e não preenche lacunas com zero. Os valores de média utilizam a contagem original de amostras.

## Minha VPS e atualização do monitoramento

A página Minha VPS consulta GET /vps/status, com autorização decidida pela API. A atualização de overview, detalhes de recursos e resumo do Dashboard passou para 5 s após cada resposta; incidentes continuam a cada 30 s. A página VPS também consulta a cada 5 s, mantém até 120 amostras em memória e descarta histórico ao sair. A MKM CLI usa consultas sob demanda e compartilha o tratamento do envelope IPC da VPS. Nenhuma consulta dispara coleta no RouterOS.

## Terminal híbrido

O Terminal possui shell real do sistema na pasta pessoal do usuário, até seis abas por janela (incluindo a CLI e abas encerradas), renomeação, limpeza, maximização e encerramento individual/coletivo. O Main limita a 12 PTYs simultâneos no aplicativo. Sessões persistem em memória durante navegação, não após logout, reload ou encerramento do aplicativo.

Diagnósticos: ping, traceroute, DNS, TCP, interfaces, rotas e WireGuard local. Selecionar equipamento ou IP/DNS manual quando aplicável. O SSH usa OpenSSH local, porta 22 por padrão, autenticação interativa ou chave local e verificação da chave de host. Não recupera automaticamente a senha do cadastro.

MKM CLI: `help`, `devices [página]`, `status`, `info ID`, `ping ID`, `trace ID`, `tcp ID PORTA`, `ssh ID [PORTA]`, `winbox ID`, `links ID [página]`, `wireguard ID [página]`, `incidents [ID] [open|resolved|all] [página]`, `vps`, `clear`, `exit`. Prefixo mkm opcional, um comando por Enter, histórico e TAB. A CLI não é um shell e não cria PTY próprio. Consulte [Terminal integrado](docs/terminal-integrado.md) para detalhes e evidências.

## Segurança e limitações

As requisições autenticadas passam pelo Main Process; o renderer utiliza métodos específicos do preload. O servidor valida os tokens e mantém sessões revogáveis. Credenciais técnicas REST permanecem criptografadas no backend e a senha nunca é devolvida pela leitura de configurações. O gateway não cadastra ou recupera senhas humanas do RouterOS; a migration 034 impede armazená-las nos campos antigos do inventário. O ambiente principal recebeu essa migration e está na 038. A sessão desktop utiliza Electron `safeStorage` no código-base publicado. Esses controles não substituem uma auditoria integral de segurança.

- O estado UP de uma interface não comprova a disponibilidade de seu provedor. A sondagem WAN permanece diagnóstica enquanto o isolamento multi-WAN não estiver homologado.
- Um handshake antigo não prova que um túnel WireGuard esteja indisponível.
- O percentual online do Dashboard é uma proporção instantânea sobre todos os equipamentos cadastrados, não SLA.
- Alertas por interface não significam envio de notificações Telegram nesta versão.
- O launcher WinBox transmite somente o endereço ao processo nativo; autenticação humana ocorre no próprio WinBox. O cache do cliente nativo e a segurança da estação são responsabilidades separadas. O listener loopback não autentica o processo local que se conecta primeiro; WinBox não possui pin de host independente implementado pelo MKM.
- Terminal local usa permissões do usuário e não é sandbox. Não salva entrada/saída em disco; processos desacoplados podem sobreviver. SSH manual legado passa pelo Renderer/IPC; SSH gerenciado exige pin RSA previamente verificado e possui auditoria central de transporte (não de comandos). A senha interativa passa pelo PTY/IPC em memória e não é intencionalmente persistida pelo MKM. Não habilite SSH público nem aceite chaves alteradas automaticamente.
- O backend foi testado com 100 equipamentos simulados e retenção de mais de um milhão de registros, com ressalvas de cadência, WAN isolada e dimensionamento anual. Não equivale a homologação comercial ou de desempenho do Electron em escala. Auditoria completa e distribuição comercial continuam pendentes.

## Validação do marco

- Backend: marco histórico de 254 testes; a revisão estável `2d2fc92` incorpora throughput V2, com 302 testes distintos aprovados no laboratório (296 suíte + 6 integração). A implantação na VPS foi relatada bem-sucedida pelo desenvolvedor.
- Monitoramento: 10 endpoints integrados ao Desktop; 11 etapas funcionais implementadas.
- Reorganização do Desktop: 65 arquivos JS/JSX analisados, 58 movimentados, 41 com imports ajustados, 109 imports recalculados e 113 referências locais verificadas.
- Main Process e preload compilados no `npm run dev`, renderer iniciado e checklist de regressão confirmado pelo desenvolvedor em 07/12/2026.
- Os gráficos e os incidentes foram observados com dados reais do equipamento de laboratório. O desenvolvedor também relatou registro de incidente após reboot.

- Terminal: 15/15 testes automatizados confirmados na etapa de diagnósticos; SSH real e consultas principais MKM validados pelo desenvolvedor. Após correções, VPS e incidentes por equipamento funcionaram. A revisão de handshake aceita o BIGINT textual retornado pela API e foi confirmada no Electron: peer ativo, idade 1min 2s.
- Suíte consolidada: `npm test` na revisão `7ce6422`: 40/40 aprovados (33 Terminal + 7 VPS), zero falhas, cancelamentos ou skips, 1773,719731 ms. Main e preload compilaram no modo dev e a CLI foi aberta. Aviso não fatal MODULE_TYPELESS_PACKAGE_JSON registrado; não foi alterado o tipo de módulos do projeto.

Os testes puros não substituem validação da UI, empacotamento, segurança ou execução nativa em Windows/macOS. Mantemos `npm run dev` até o MVP; build de distribuição será homologado posteriormente.

## Documentação

- [Gateway administrativo — Etapa 10](docs/gateway-administrativo-etapa-10-electron.md)
- [Fechamento da Etapa 10 — regressão e limites](docs/fechamento-etapa-10.md)
- [Arquitetura do Desktop](docs/arquitetura-desktop.md)
- [Integração da API de monitoramento](docs/integracao-api-monitoramento.md)
- [Minha VPS](docs/integracao-minha-vps.md)
- [Sincronização do monitoramento](docs/sincronizacao-monitoramento.md)
- [Terminal integrado e MKM CLI](docs/terminal-integrado.md)
- [Diário de desenvolvimento de 08/12/2026](docs/diario-dev_08-12-26.md)
- [Diário de desenvolvimento de 07/12/2026](docs/diario-dev_07-12-26.md)
- [Documentação do servidor Ubuntu](docs/documentacao-servidor-ubuntu-mikrotik-manager.md)
- [Diário de 29/11/2026 — migração do SQLite](docs/diario-dev-29-11-2026.md)
- Diários anteriores na pasta `docs/`.

Repositório do backend: [mikrotik-manager-api](https://github.com/gabrielconstantinogh-eng/mikrotik-manager-api). Referência histórica anterior ao provisionamento: `2d2fc92`. A Etapa 10 e a estabilização posterior integram a linha de desenvolvimento atual. O repositório [mikrotik-manager-simulator](https://github.com/gabrielconstantinogh-eng/mikrotik-manager-simulator) contém os benchmarks.

## Próximas fases

Retomar as demais páginas do Desktop rumo ao MVP interno e, posteriormente, homologar Windows, empacotamento, segurança, auditoria SSH, isolamento WAN, armazenamento anual e distribuição. A regressão final da Etapa 10 foi aprovada no laboratório. O ambiente principal interno foi implantado; distribuição comercial permanece separada.

## Índice integral dos documentos históricos

- [arquitetura desktop](docs/arquitetura-desktop.md)
- [diario dev 29 11 2026](docs/diario-dev-29-11-2026.md)
- [diario dev_07 12 26](docs/diario-dev_07-12-26.md)
- [diario dev_08 12 26](docs/diario-dev_08-12-26.md)
- [diario dev_14 11 26](docs/diario-dev_14-11-26.md)
- [diario dev_15 11 26](docs/diario-dev_15-11-26.md)
- [diario dev_15 11 26_pt2](docs/diario-dev_15-11-26_pt2.md)
- [diario dev_28 11 26](docs/diario-dev_28-11-26.md)
- [documentacao servidor ubuntu mikrotik manager](docs/documentacao-servidor-ubuntu-mikrotik-manager.md)
- [fechamento etapa 10](docs/fechamento-etapa-10.md)
- [gateway administrativo etapa 10 electron](docs/gateway-administrativo-etapa-10-electron.md)
- [integracao api monitoramento](docs/integracao-api-monitoramento.md)
- [integracao minha vps](docs/integracao-minha-vps.md)
- [provisionamento etapa 9 fechamento electron](docs/provisionamento-etapa-9-fechamento-electron.md)
- [provisionamento etapa 9 interface](docs/provisionamento-etapa-9-interface.md)
- [sincronizacao monitoramento](docs/sincronizacao-monitoramento.md)
- [terminal integrado](docs/terminal-integrado.md)

Os diários e documentos anteriores registram o estado da época; não executar seus procedimentos sem conferir o perfil e a release atuais.
