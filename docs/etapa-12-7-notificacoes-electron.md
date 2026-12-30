# Etapa 12.7 — Lote B: fundação Electron
Base main e15dcce; API feature/stage-12-notifications 9b9b715.
Branch separada feature/stage-12-notifications. 13 contratos HTTP fixos,
validação de IDs/paginação/entrada, projeção explícita de saída.
IPC restrito ao webContents registrado e frame principal, URL sem hash,
sessão existente com epoch; limite de 3 consultas simultâneas e
40/min por processo. Preload não expõe URL/token arbitrários.
Somente leitura em ambiente lab de desenvolvimento (MKM_API_ENV=lab);
produção e builds empacotados desabilitados. Mutações deliberadamente
bloqueadas no main mesmo em lab até Lote C. Nenhum fake de backend.
Sidebar e rota autenticada /notificacoes, tela de canais, estados de
carregamento/vazio/erro/desabilitado e paginação real quando API lab
disponível. Sem formulário de vínculo ou preferências nesta etapa.
Sem novos pacotes, sem alterar configuração de API ou produção.
Testes de contrato/JSX preparados, não executados neste ambiente.
Para visualizar no desktop comum: npm run dev; tela mostra integração
em preparação, sem chamadas de notificações à API de produção.
Para dados reais requer API lab separada com migrations/flags aprovadas.
Pendências: homologação UI, integração IPC real e formulários Lote C,
broker independente, rebind e credenciais definitivas. Não mergear.

## Lote C.1 — configuração de destinatários existentes
Print fornecido pelo usuário confirma renderização inicial e Sidebar
no ambiente comum. Resultado npm test anterior não fornecido.
Componente modular para estado, revogação explícita, escopo paginado,
preferências e histórico/digests. Escritas somente no desenvolvimento
lab com MKM_NOTIFICATION_LAB_CONFIG=1, API lab com flags correspondentes.
Sem fake de backend, sem alterações em produção. Enrollment/renew/
confirmEmail continuam bloqueados no main até integração do broker.
Dados não persistidos no renderer, sem retry automático de mutação,
reconsulta após resultado ambíguo. Testes JSX ampliados, ainda não
executados. Visualização comum continua em preparação; dados e
formulários exigem destinatário existente no lab. Próximo C.2:
formulários de vinculação e laboratório integrado do broker.
