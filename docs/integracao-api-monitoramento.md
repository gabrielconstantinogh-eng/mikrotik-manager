# Integração da API de monitoramento com o Desktop

**Marco:** Monitoring v1 — 07/12/2026  
**Referência do backend:** `c115f2f4d6cdf4b1da2e0fd91bd045aa41be69cf` em [mikrotik-manager-api](https://github.com/gabrielconstantinogh-eng/mikrotik-manager-api).

Este documento descreve os contratos utilizados pelo Desktop. A fonte definitiva de validação, persistência e regras de negócio é o backend. Os exemplos de requisição abaixo não contêm credenciais nem dependem de um endereço de servidor específico.

## 1. Caminho das requisições

```text
React → monitoringService → window.api.monitoring → preload/IPC
      → monitoringHandlers → monitoringApiService / monitoringConfigApiService
      → authenticatedApiClient → apiClient → HTTPS/Nginx → Fastify → PostgreSQL
```

Arquivos após a reorganização:

- `src/main/modules/monitoring/monitoringHandlers.js`
- `src/main/modules/monitoring/monitoringApiService.js`
- `src/main/modules/monitoring/monitoringConfigApiService.js`
- `src/main/shared/http/authenticatedApiClient.js`
- `src/main/shared/http/apiClient.js`
- `src/preload/index.js`
- `src/renderer/src/features/monitoring/shared/services/monitoringService.js`

O access token acompanha a chamada HTTP como `Authorization: Bearer ...`. O renderer não precisa obter os tokens para consultar métricas. O cliente autenticado trata expiração com renovação compartilhada e uma repetição após HTTP 401. As operações de configuração não possuem repetição automática para conflitos 409 ou falhas de transporte de resultado incerto.

## 2. Mapa dos dez endpoints

| Método e rota | Método do serviço Desktop | Canal IPC |
|---|---|---|
| GET `/monitoring/overview` | `getOverview(options)` | `monitoring:overview` |
| GET `/monitoring/equipments/:id` | `getEquipment(id)` | `monitoring:equipment` |
| GET `/monitoring/equipments/:id/interfaces` | `getInterfaces(id, options)` | `monitoring:interfaces` |
| GET `/monitoring/equipments/:id/links` | `getLinks(id, options)` | `monitoring:links` |
| GET `/monitoring/equipments/:id/wireguard` | `getWireGuard(id, options)` | `monitoring:wireguard` |
| GET `/monitoring/equipments/:id/metrics` | `getHistory(id, options)` | `monitoring:history` |
| GET `/monitoring/events` | `getEvents(options)` | `monitoring:events` |
| GET `/monitoring/equipments/:id/settings` | `getSettings(id)` | `monitoring:settings` |
| PUT `/monitoring/equipments/:id/settings` | `updateSettings(id, data)` | `monitoring:update-settings` |
| PATCH `/monitoring/interfaces/:id` | `updateInterface(id, data)` | `monitoring:update-interface` |

O namespace `window.api.monitoring` expõe os métodos acima. O CRUD comum, a autenticação e a abertura WinBox permanecem nos domínios anteriores.

### Regras comuns

- IDs são strings decimais positivas até o limite de BIGINT assinado (`9223372036854775807`). O ID de equipamento não deve ser confundido com o de interface ou peer.
- Endpoints paginados aceitam `limit` entre 1 e 100 e `offset` entre 0 e 10000. `pagination.has_more` informa se existe outra página. Nem todas as respostas paginadas oferecem total global.
- `as_of` representa o horário de referência da consulta no servidor. `collected_at`/`last_seen_at` representam observações, e não o momento da renderização.
- HTTP 200 com lista vazia é uma consulta bem-sucedida. HTTP 400 indica parâmetros/payload inválidos; HTTP 401 indica autenticação inválida; HTTP 404 pode indicar registro inexistente; HTTP 409 indica conflito temporário de configuração. Erros de banco/serviço não devem ser exibidos como estados saudáveis.

## 3. Overview e recursos do sistema

### 3.1. GET overview

Exemplo: `/monitoring/overview?limit=50&offset=0`.

A resposta possui `as_of`, `summary`, `pagination` e `items`. Os totais de `summary` abrangem os equipamentos cadastrados, não somente os itens da página. Estados conhecidos: `online`, `offline`, `auth_error`, `tls_error`, `api_error`, `unknown`, `disabled`, `not_configured`.

`offline` é indisponibilidade observada pelo motor; erros TLS, autenticação e API são categorias próprias. Monitoramento desabilitado ou não configurado não equivale a roteador inacessível. A API reavalia a atualidade do estado ao responder.

O overview permite acessar `#/monitoramento/:id`. A pesquisa no cliente abrange a página carregada. O Dashboard utiliza os totais globais para o gráfico de rosca e para a contagem dos estados de atenção (offline, três categorias de erro e unknown), e pagina o inventário de equipamentos em grupos de 100.

### 3.2. GET detalhes

Exemplo: `/monitoring/equipments/1`.

Retorna identificação, nome, host, descrição, favorito, estado, indicação de configuração/habilitação, horários de checagem e sucesso, intervalos e `resources`. Cada métrica contém `metric_type`, `value`, `unit`, `collected_at` e `fresh`.

Métricas de recursos:

| Campo | Unidade |
|---|---|
| `cpu_load`, `memory_usage`, `disk_usage` | percent |
| `memory_total`, `memory_free`, `memory_used` | bytes |
| `disk_total`, `disk_free`, `disk_used` | bytes |
| `uptime` | seconds |

A página Visão geral mostra CPU, RAM, disco, uptime e informações do monitoramento. Métricas atuais exigem estado online, `fresh: true` e valor numérico finito. Dados indisponíveis não se tornam zero. As barras de recursos utilizam 75% e 90% como faixas visuais de atenção e vermelho; não são critérios de incidentes do backend.

## 4. Inventário de interfaces

Exemplo: `/monitoring/equipments/1/interfaces?limit=50&offset=0`.

A resposta paginada contém `equipment_id`, `equipment_status`, `as_of`, `pagination` e `items`. Cada interface disponibiliza `interface_id`, `name`, `type`, `comment`, `classification`, `alerts_enabled`, `operational_status`, `fresh`, `last_known`, contadores e datas de descoberta/observação.

Estados operacionais:

| Estado | Interpretação |
|---|---|
| `up` | Interface em operação segundo observação válida. |
| `down` | Interface inoperante; não necessariamente incidente (porta sem uso, por exemplo). |
| `disabled` | Interface administrativamente desabilitada. |
| `missing` | Interface reportada como ausente no inventário, quando a observação é considerada válida. |
| `unknown` | Estado atual não confiável ou indisponível. |

`rx_bytes`, `tx_bytes`, `rx_errors`, `tx_errors` são contadores acumulados retornados como strings ou nulos; os formatadores preservam precisão com BigInt. A aba lista até 50 interfaces por página e filtra por nome, comentário, tipo e classificação. Indicadores de quantidade, UP e DOWN se referem à página carregada, não a todos os registros.

## 5. Monitoramento WAN

Exemplo: `/monitoring/equipments/1/links?limit=10&offset=0`.

Seleciona interfaces classificadas internamente como `wan_primary` ou `wan_secondary`. Cada link inclui os campos da interface, `traffic.download`, `traffic.upload`, `probe`, `path_verified` e `internet_status`.

Cada taxa em `traffic` possui `value`, `unit` (`bps`), `collected_at` e `fresh`. A taxa representa a diferença de contadores entre observações dividida pelo tempo real decorrido. Não mede a velocidade contratada nem realiza speed test. A interface exibe RX/TX acumulados separadamente em unidades binárias.

O objeto `probe` apresenta `diagnostic_status`, `collected_at`, `fresh`, `latency_avg_ms`, `packet_loss_percent`, `packets_sent` e `packets_received`. O coletor realiza sondagens a dois destinos, com três pacotes cada. A leitura requer observações coerentes; perda total pode ser válida sem latência média. Os resultados possíveis da sondagem são `online`, `degraded`, `offline`, `unknown`.

**Restrição de homologação:** `path_verified` permanece falso no ambiente atual. Uma sondagem bem-sucedida pode não provar qual WAN conduziu o tráfego; portanto `internet_status` permanece desconhecido. A aplicação exibe aviso explícito tanto no painel WAN quanto nas séries históricas de sondagem. Não gerar SLA de ISP a partir desses dados diagnósticos. Uma WAN UP tampouco comprova acesso à internet.

## 6. Monitoramento WireGuard

Exemplo: `/monitoring/equipments/1/wireguard?limit=10&offset=0`.

A resposta paginada contém peers associados a interfaces. Campos utilizados:

- `peer_id`, `interface_id`, `interface_name`, `name`, `comment`;
- `endpoint_address`, `endpoint_port`, `current_endpoint_address`, `current_endpoint_port`;
- `allowed_addresses`, `persistent_keepalive_seconds`;
- `status`, `fresh`, `disabled`, `last_known`, `alerts_enabled`;
- `handshake_age_seconds`, `last_handshake_at`, `first_seen_at`, `last_seen_at`;
- `rx_bytes`, `tx_bytes` e taxas em `traffic.download`/`traffic.upload`.

O coletor considera handshake até 180 segundos recente, quando a observação e o estado administrativo são válidos. Estados previstos: `active`, `stale`, `never_connected`, `disabled`, `unknown`. `never_connected` depende de confirmação do coletor, ainda não homologada para o significado do valor zero do RouterOS. Handshake antigo não é sinônimo de queda do túnel. Não recalcular o estado no cliente como se fosse uma verificação ponta a ponta.

O frontend formata a idade observada na coleta e endpoints IPv4/IPv6/DNS, apresenta allowed addresses separadamente e omite métricas atuais quando não há observação confiável. A lista não solicita chaves privadas nem preshared keys. O painel monitora peers dos MikroTiks, não diretamente os peers da VPS.

## 7. Histórico de métricas

### Consulta

`GET /monitoring/equipments/:id/metrics` exige `metric`, `from` e `to`; `resolution` pode ser `raw`, `5m` ou `1h`. O Desktop sempre informa a resolução. Datas UTC em ISO 8601; intervalo inicial inclusivo e final exclusivo. As séries consolidadas devem ter início e fim alinhados à resolução. O backend rejeita datas futuras, intervalos invertidos, consultas fora da retenção e mais de 10.000 pontos.

| Escopo | Métricas oferecidas no Desktop | Parâmetros adicionais |
|---|---|---|
| Equipamento | `cpu_load`, `memory_usage`, `disk_usage`, `uptime` | Nenhum |
| WAN | `rx_rate`, `tx_rate`, `probe_latency_avg`, `probe_packet_loss` | `interface_id` |
| Peer | `wireguard_rx_rate`, `wireguard_tx_rate`, `wireguard_handshake_age` | `interface_id` e `peer_id` |

O backend oferece também métricas de capacidade de memória/disco, quantidade de pacotes e contadores históricos de peers; não são todas opções do seletor atual. Métricas históricas acumuladas não devem ser somadas para calcular volume de tráfego.

Exemplo ilustrativo de uma hora consolidada:

```http
GET /monitoring/equipments/1/metrics?metric=cpu_load&resolution=5m&from=2026-12-07T01:00:00Z&to=2026-12-07T02:00:00Z
```

### Retenção, intervalo máximo e presets

| Resolução | Retenção padrão | Janela máxima de uma consulta | Presets Desktop |
|---|---:|---:|---|
| raw | 7 dias | 1 dia | 1h, 6h |
| 5m | 90 dias | 7 dias | 24h, 7d |
| 1h | 365 dias | 365 dias | 30d, 90d, 365d |

Os presets consolidados terminam no último intervalo completo. A implementação usa o horário de referência recebido da API para construir janelas em UTC, reduzindo erros de relógio local. Retenção não significa que todos os dias estejam preenchidos; a cobertura depende de quando a coleta começou e da disponibilidade.

### Resposta e visualização

A resposta inclui escopo, unidade, IDs, resolução, `resolution_seconds`, `from`, `to`, `point_count` e `points`. Cada ponto contém `timestamp`, `value`, `min`, `max`, `sum`, `sample_count`, `first_sample_at`, `last_sample_at`.

O gráfico Recharts utiliza eixo temporal real. Para consolidações, cada bucket sem amostras recebe valor visual `null`; para dados brutos, intervalos longos são interrompidos a partir de uma heurística de aproximadamente três intervalos de coleta (mínimo de 30 segundos). Isso não é uma métrica de disponibilidade. Não ligar pontos artificialmente através de lacunas detectadas.

A média do período é `sum(point.sum) / sum(point.sample_count)`. Mínimo e máximo globais vêm dos respectivos extremos dos pontos. Exemplo: nove amostras com média 10 e três com média 40 produzem média ponderada 17,5, não 25. A perda histórica apresentada é a média das porcentagens de sondagem, não uma nova divisão do total de pacotes perdidos pelo total enviado.

O painel oferece tooltip com média, mínimos/máximos e contagem; a opção de linhas de mínimo e máximo auxilia na investigação de picos. A consulta é sob demanda por uma métrica de cada vez, limitando carga e preservando o controle do usuário.

## 8. Central de incidentes

`GET /monitoring/events` aceita `status` (`all`, `open`, `resolved`), `severity` (`info`, `warning`, `critical`), `event_type`, `equipment_id`, `interface_id`, `from`, `to`, `limit` e `offset`. O filtro de interface requer equipamento; não foi exposto na UI desta versão. Para intervalo explícito, informar início e fim, com duração máxima de 365 dias. Sem datas, consulta o histórico disponível. O servidor inclui incidentes que se sobrepõem à janela, inclusive os iniciados antes dela.

Tipos suportados:

| event_type | Significado |
|---|---|
| `equipment_unreachable` | Equipamento inacessível |
| `equipment_auth_error` | Erro de autenticação |
| `equipment_tls_error` | Erro TLS |
| `equipment_api_error` | Erro da API RouterOS |
| `link_interface_down` | Interface WAN inoperante |
| `link_internet_down` | Internet indisponível (depende de homologação) |
| `link_packet_loss` | Perda de pacotes (depende de homologação) |
| `link_high_latency` | Latência elevada (depende de homologação) |

A resposta apresenta `summary` com `open`, `critical_open`, `resolved` e `total`, além de filtros, paginação e itens. O resumo é calculado no servidor sobre todos os registros correspondentes aos filtros. Cada registro contém identificação, equipamento/interface, mensagem, severidade, horários, estado, duração em segundos e detalhes autorizados, quando disponíveis.

O estado resulta da confirmação do Monitoring Engine; não há botão de encerramento manual. A duração é calculada do início à resolução ou até `as_of` se o incidente continua aberto, não apenas o trecho dentro do período selecionado. A interface oferece 25 incidentes por página, filtros combináveis, atualização periódica e navegação para o equipamento. `#/monitoramento/incidentes?equipment_id=1` inicia com filtro de equipamento.

O Dashboard consulta separadamente `status=open` e `status=all`, com `limit=5`. A ausência de incidentes não comprova disponibilidade, pois podem existir lacunas de observação ou falhas ainda não confirmadas.

## 9. Configurações de monitoramento

### GET settings

Retorna `equipment_id`, `configured`, `enabled`, `rest_port`, `username`, `has_password`, `updated_at` e os quatro intervalos (`resource_interval_seconds`, `interface_interval_seconds`, `link_interval_seconds`, `wireguard_interval_seconds`). Para equipamento ainda não configurado, fornece valores padrão, com `configured: false`. Não retorna a senha, ciphertext, nonce ou tag.

### PUT settings

Campos obrigatórios: `enabled` booleano, `restPort` inteiro de 1 a 65535, `username` não vazio, até 150 caracteres e sem dois-pontos. Campo opcional `password`, quando presente, string não vazia de até 256 caracteres. Nenhum dos quatro intervalos faz parte do payload aceito.

Exemplo de payload que preserva uma credencial previamente cadastrada:

```json
{
  "enabled": true,
  "restPort": 8443,
  "username": "mkmanager-monitor"
}
```

Sem credencial existente, habilitar requer senha válida; a rede de monitoramento é validada no backend. Omitir senha preserva o material criptográfico anterior. Enviar nova senha substitui a anterior. O formulário exige também a nova senha ao trocar o usuário quando há credencial armazenada. O campo de senha é limpo após tentativa de gravação. Salvar não verifica automaticamente a conectividade; o resultado aparece nas próximas coletas.

O frontend recarrega a configuração antes de gravar e compara campos editáveis; isso reduz risco de sobrescrita, mas não é controle atômico de versão. Não utilizar `updated_at` como versão exclusiva de configuração sem revisar os efeitos das coletas. Alterações são persistidas e auditadas transacionalmente pelo backend.

### PATCH interface

Exemplo de classificação interna, sem alteração no RouterOS:

```http
PATCH /monitoring/interfaces/6
Content-Type: application/json
```

```json
{
  "classification": "lan",
  "alerts_enabled": false
}
```

O ID no caminho é o ID da interface (exemplo ilustrativo). A operação é parcial, aceita `classification` e/ou `alerts_enabled`. Classificações: `unclassified`, `wan_primary`, `wan_secondary`, `lan`, `vlan`, `wireguard`, `other`. O servidor valida a interface e o equipamento associado, aplica o bloqueio e registra auditoria. Alterar a classificação não modifica roteamento, firewall ou configuração física. Alertas ainda não enviam notificações Telegram.

A tela mantém edição individual e recarregamento manual, com 50 interfaces por página. O formulário não é sobrescrito por polling. Para 409, orientar tentativa manual após a coleta. Para falha de transporte durante escrita, o resultado pode ser incerto: recarregar os registros antes de tentar novamente. Não usar retry indiscriminado.

## 10. Operação, habilitação e limites

Para adicionar um equipamento ao monitoramento: cadastrar o equipamento pelo CRUD; preparar usuário REST de privilégio restrito, serviço HTTPS e certificado confiável, conectividade a partir da VPS pela VPN; abrir Monitoramento → equipamento → Configurações; habilitar e salvar a credencial; aguardar coletas; classificar WANs e alertas de acordo com a função real de cada interface. O Desktop não provisiona certificados, serviços, usuários ou firewall RouterOS automaticamente. A configuração do servidor está documentada separadamente.

Os intervalos de coleta permanecem exclusivamente sob administração do servidor. Os defaults 30/30/30/60 segundos não são promessas de frequência exata. O cliente não deve aumentar automaticamente o volume de requisições por equipamento. A integração atual foi validada em laboratório, com 254 testes do backend e 10 rotas de monitoramento registradas/protegidas. Ainda falta homologação multi-WAN, carga em escala, revisão integral de segurança, testes automatizados próprios do Desktop e relatórios SLA.
