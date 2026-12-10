# Minha VPS — integração Desktop (07/12/2026)

Implementação inicial da página Minha VPS, baseada no backend homologado em
mikrotik-manager-api, commit 3a954f8. A validação visual e operacional do Desktop
ainda deve ser realizada no Linux Mint antes da integração à branch de trabalho.

## Arquitetura

```text
React (features/vps)
  -> vpsService -> window.api.vps.getStatus()
  -> IPC vps:status -> vpsHandlers -> vpsApiService
  -> authenticatedApiClient -> GET /vps/status via HTTPS
```

O token permanece no Main Process; o preload disponibiliza apenas a operação
sem argumentos. O IPC retorna { ok, data } ou { ok: false, statusCode }, sem
expor detalhes internos. A autorização é decidida pela API (VPS_STATUS_USER_IDS);
não existe uma lista de IDs duplicada no Desktop.

## Interface e atualização

- A rota /vps utiliza o item Minha VPS já existente na Sidebar.
- Cards de CPU, RAM, disco, banco, uptime e load average.
- Gráfico de CPU/RAM e gráfico RX/TX por interface com Recharts.
- Histórico limitado a 120 pontos em memória, descartado ao sair da página.
- Polling após a resposta, intervalo de cinco segundos, sem sobreposição na
  mesma montagem; limpeza do timer e descarte de respostas após desmontagem.
- Cache repetido não gera novos pontos; contadores de rede são subtraídos como
  BigInt; intervalos acima de 30 segundos e resets não geram taxa.
- Falhas HTTP 401/403 interrompem o polling e limpam os dados; 429 pausa por
  60 segundos; falhas de transporte permitem nova tentativa. Métricas nulas
  são apresentadas como indisponíveis.
- Não há operações de administração remota, dependências novas ou mudanças
  no backend. Estado de unidade ativa não comprova conectividade dos peers,
  sucesso da retenção ou saúde integral do banco.

## Validação prevista

```bash
node --test tests/vps/vpsMetrics.test.mjs
npm run dev
```

Conferir abertura da página, dados da API, atualização dos gráficos, saída e
retorno à página e tratamento de erros. Se houver uma conta não autorizada
disponível, conferir a mensagem de acesso restrito. Não executar build nesta
etapa. Registrar os resultados reais após a homologação.

## Complemento de 08/12/2026

Página utilizada pelo desenvolvedor durante os benchmarks e a fase do
Terminal. A MKM CLI usa o mesmo GET /vps/status e compartilha
vpsStatusResponse.mjs com vpsService; o envelope IPC é desempacotado
antes do consumo, mantendo statusCode para o hook. Consulta CLI
observada às 18:43:14 UTC: CPU 11,5%, RAM 512,23 MiB, disco 6,76 GiB,
banco 32,29 MiB, seis serviços ativos. Não é teste de carga nem
validação de erros de autorização na interface. Sete testes VPS
integram npm test. Na revisão 7ce6422, os sete testes VPS passaram,
assim como os 33 do Terminal (40/40, sem falhas). A abertura da
página gráfica Minha VPS após a revisão final não foi explicitamente
confirmada; não confundir a suíte pura com teste de interface.
