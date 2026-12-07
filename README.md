# MikroTik Manager

Aplicação desktop para gerenciamento e monitoramento centralizado de equipamentos MikroTik. Desenvolvida com Electron e React, integra a operação dos técnicos a uma API REST autenticada, hospedada em uma VPS Ubuntu com PostgreSQL.

**Marco de desenvolvimento:** Monitoring v1 — primeira versão funcional do módulo de monitoramento, validada em laboratório em 07/12/2026. Não corresponde a uma versão comercial nem a uma homologação de produção em larga escala.

## Visão geral

O projeto nasceu para facilitar o cadastro de roteadores, a verificação de conectividade e a abertura automatizada do WinBox. A persistência anteriormente local em SQLite foi substituída pela API centralizada, permitindo que diferentes estações de trabalho utilizem os mesmos registros. A etapa atual acrescenta a coleta autônoma de métricas, o histórico de incidentes e uma interface completa de monitoramento.

### Funcionalidades

| Área | Funcionalidades |
|---|---|
| Autenticação | Login, restauração da sessão, renovação de tokens e logout. |
| Equipamentos | Cadastro, consulta, edição e exclusão de equipamentos; favoritos. |
| Conexões | Verificação local de conectividade e porta WinBox; abertura automatizada do WinBox. |
| Dashboard | Indicadores globais, distribuição de estados, equipamentos que exigem atenção, incidentes ativos e recentes. |
| Monitoramento | Overview paginado, pesquisa na página, detalhes individuais e atualização periódica. |
| Recursos | CPU, memória RAM, armazenamento e uptime. |
| Interfaces | Inventário, tipos, comentários, estados operacionais, classificação, RX/TX acumulado, erros e alertas. |
| Links WAN | Taxas RX/TX, latência, perda de pacotes, sondagens e contadores acumulados. |
| WireGuard | Peers, endpoints, allowed addresses, keepalive, handshakes e tráfego. |
| Histórico | Gráficos interativos, filtros de métrica, período e escopo; média ponderada, mínimos e máximos. |
| Incidentes | Filtros globais, severidade, estado, duração e navegação para o equipamento afetado. |
| Configuração | Habilitação do monitoramento, usuário e senha REST, porta HTTPS, classificação das interfaces e alertas. |

As opções adicionais **Minha VPS** e **Terminal** na navegação foram preservadas; suas funcionalidades específicas não fazem parte da homologação documentada deste ciclo.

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
    M -->|VPN e conectividade local| MT
    M --> W[WinBox local]
```

O Desktop não acessa diretamente o PostgreSQL. O motor de monitoramento é executado na VPS, portanto a coleta não depende de o aplicativo estar aberto. A tela Conexões verifica o acesso a partir da estação do técnico; a tela Monitoramento reflete a perspectiva da VPS. Esses estados podem divergir legitimamente.

- **Desktop:** Electron, React, Electron Vite, React Router (HashRouter), Tailwind CSS, Lucide React, Recharts e JavaScript.
- **Servidor:** Node.js, Fastify, PostgreSQL, Nginx, systemd e integração RouterOS REST HTTPS.
- **Rede:** WireGuard em arquitetura hub-and-spoke e RouterOS 7 (ambiente atual acima da versão 7.20).

## Estrutura do projeto

```text
src/
├── main/                    # Processo principal do Electron
│   ├── index.js
│   ├── modules/             # auth, equipments, connectivity, monitoring, winbox
│   └── shared/http/         # cliente HTTP e cliente autenticado
├── preload/index.js         # ponte IPC para o renderer
└── renderer/
    ├── index.html
    └── src/
        ├── App.jsx          # autenticação e composição de rotas
        ├── main.jsx         # entrada do React
        ├── assets/          # estilos e imagens
        ├── layouts/         # MainLayout e Sidebar
        ├── shared/          # componentes e páginas compartilhadas
        └── features/        # auth, dashboard, equipments, connectivity, monitoring
```

O módulo `features/monitoring` é subdividido em `pages`, `overview`, `resources`, `interfaces`, `wan`, `wireguard`, `history`, `incidents`, `configuration` e `shared`. Consulte [Arquitetura do Desktop](docs/arquitetura-desktop.md) para a estrutura detalhada e convenções de manutenção.

## Desenvolvimento local

Pré-requisitos: Node.js e npm compatíveis com as dependências do `package.json`, ambiente gráfico para Electron, acesso HTTPS à API e conta autorizada. O ambiente validado é Linux Mint. Para conectividade direta e abertura do WinBox, a estação precisa de acesso à rede dos MikroTiks (VPN) e do executável WinBox configurado conforme o serviço local.

```bash
npm ci
npm run dev
```

Para compilar os três processos do Electron:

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

## Monitoramento e dados históricos

O Monitoring Engine consulta os equipamentos cadastrados conforme as configurações administradas no servidor. Os intervalos padrão são 30 segundos para recursos, interfaces e WAN, e 60 segundos para WireGuard. A periodicidade observada pode ser maior em função da duração das coletas, do agendamento ou de falhas. Os intervalos são somente leitura no Desktop por decisão arquitetural: alterar indiscriminadamente a frequência de coleta pode comprometer a capacidade do banco e da VPS.

| Resolução | Retenção padrão | Períodos oferecidos no Desktop |
|---|---:|---|
| Bruta | 7 dias | 1h e 6h |
| 5 minutos | 90 dias | 24h e 7d |
| 1 hora | 365 dias | 30d, 90d e 365d |

A resolução e a duração máxima de cada consulta também são validadas pela API. O histórico não inventa amostras antes do início do monitoramento e não preenche lacunas com zero. Os valores de média utilizam a contagem original de amostras.

## Segurança e limitações

As requisições autenticadas passam pelo Main Process; o renderer utiliza métodos específicos do preload. O servidor valida os tokens e mantém sessões revogáveis. Credenciais dos equipamentos são armazenadas com criptografia no backend; a senha REST existente nunca é devolvida pela leitura de configurações. A sessão desktop utiliza Electron `safeStorage` no código-base publicado. Esses controles não substituem uma auditoria integral de segurança.

- O estado UP de uma interface não comprova a disponibilidade de seu provedor. A sondagem WAN permanece diagnóstica enquanto o isolamento multi-WAN não estiver homologado.
- Um handshake antigo não prova que um túnel WireGuard esteja indisponível.
- O percentual online do Dashboard é uma proporção instantânea sobre todos os equipamentos cadastrados, não SLA.
- Alertas por interface não significam envio de notificações Telegram nesta versão.
- O WinBox iniciado por argumentos de processo pode expor credenciais a observadores locais com permissões suficientes; ocultar a janela do terminal não elimina esse risco.
- Não há homologação de desempenho em larga escala, auditoria completa do Desktop ou distribuição comercial concluída.

## Validação do marco

- Backend: 254 testes automatizados aprovados e 19 rotas de aplicação registradas (além da rota de saúde, conforme a validação do backend).
- Monitoramento: 10 endpoints integrados ao Desktop; 11 etapas funcionais implementadas.
- Reorganização do Desktop: 65 arquivos JS/JSX analisados, 58 movimentados, 41 com imports ajustados, 109 imports recalculados e 113 referências locais verificadas.
- Main Process e preload compilados no `npm run dev`, renderer iniciado e checklist de regressão confirmado pelo desenvolvedor em 07/12/2026.
- Os gráficos e os incidentes foram observados com dados reais do equipamento de laboratório. O desenvolvedor também relatou registro de incidente após reboot.

Esses resultados não equivalem a uma suíte de testes automatizados do frontend nem a uma confirmação de build de produção após a reorganização. Execute `npm run build` antes de versionar a entrega.

## Documentação

- [Arquitetura do Desktop](docs/arquitetura-desktop.md)
- [Integração da API de monitoramento](docs/integracao-api-monitoramento.md)
- [Diário de desenvolvimento de 07/12/2026](docs/diario-dev_07-12-26.md)
- [Documentação do servidor Ubuntu](docs/documentacao-servidor-ubuntu-mikrotik-manager.md)
- [Diário de 29/11/2026 — migração do SQLite](docs/diario-dev-29-11-2026.md)
- Diários anteriores na pasta `docs/`.

Repositório do backend: [mikrotik-manager-api](https://github.com/gabrielconstantinogh-eng/mikrotik-manager-api). Referência do backend no encerramento deste ciclo: `c115f2f4d6cdf4b1da2e0fd91bd045aa41be69cf`.

## Próximas fases

Notificações Telegram, homologação multi-WAN, relatórios de disponibilidade e SLA, revisão de segurança do Desktop, backups e restauração, testes de escalabilidade e empacotamento para distribuição. O marco atual encerra a implementação funcional em laboratório, sem declarar essas iniciativas concluídas.
