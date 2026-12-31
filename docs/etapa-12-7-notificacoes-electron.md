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

## Homologação do Lote B e implementação C.2
Saída fornecida pelo usuário: revisão 5be395d, npm test 105/105,
zero fail/skip, npm run dev:primary compilou main/preload e iniciou
renderer; print confirmou tela. Warning MODULE_TYPELESS_PACKAGE_JSON
não bloqueante; sem alteração global de package.json.
C.2: formulários de vínculo Telegram (Chat ID privado) e email,
confirmação email, instruções de confirmação no bot, renovação
após expiração e reconsulta explícita. Sem armazenamento local de
código/destino e sem retry automático após resultado ambíguo.
Main exige lab de desenvolvimento + MKM_NOTIFICATION_LAB_CONFIG=1
+ MKM_NOTIFICATION_LAB_ENROLLMENT=1 para operações de vínculo.
Formulários podem ser inspecionados no desktop comum, mas envio
bloqueado. Não existe bot discovery automático nesta versão.
API lab, broker em processo separado e confirmação via polling
ainda precisam de integração C.3. Não habilitar flags em produção.
C.1/C.2 testes e comportamento ainda não homologados.

## C.3.2 — acesso interativo
Script dev:notifications-lab seleciona API fixa loopback 13001,
habilita config/enrollment no desenvolvimento e separa perfil
-notifications-lab (sem reutilizar sessão de produção ou lab anterior).
Após login, rota inicial redireciona para notificações. Túnel Node
scripts/notification-lab-tunnel.mjs usa SSH já autenticado, host key
conhecida, docker exec dentro de container descartável, sem porta
pública. Requer chave SSH funcional em BatchMode e acesso docker.
Não usar senha/conta de produção no Electron lab.
Somente destinos de fixture integration@example.org e 987654321.
Código email aparece no terminal da VPS; Telegram simulado via polling.
Outras telas não fazem parte do backend interativo; não usá-las no lab.
Sem entrega real ou workers de alertas; históricos podem ficar vazios.
Testes pendentes, nenhuma mudança no ambiente produtivo.

## C.3.2 — homologação interativa aprovada (30/12/2026)
Revisões exercitadas: Electron 0db5658 e API 4cc1189.
Evidência: checklist de homologação enviado pelo operador, 20/20
cenários aprovados. Inicialização da API confirmada e login real no
Electron após autenticação SSH por chave. Não houve necessidade de
alterar configuração do sshd. Nenhuma credencial registrada aqui.

- Email (4/4): solicitação, código sintético recebido no console,
  confirmação pelo Electron, destinatário verificado.
- Telegram (3/3): solicitação, confirmação via polling simulado,
  destinatário verificado.
- Configuração (4/4): habilitar, autorizar equipamento de laboratório,
  desabilitar/reabilitar, remover/restaurar autorização.
- Digest (5/5): alertas imediatos, resumo diário, horário 18:00,
  America/Sao_Paulo, persistência das preferências.
- Final (4/4): consultar ambos históricos, persistência após fechar
  e reabrir Electron, revogação no fim do teste.

Aprovado no escopo interativo. Consulta dos históricos não comprova
entregas reais. Persistência ao reiniciar Electron não comprova
persistência após destruir container. Resultado npm test na revisão
C.3.2 não foi fornecido; 105/105 confirmados na revisão Lote B.
Pendências: revisão visual e regressão final Lote D, renovação,
rebind, runtime systemd e testes de provedor real antes de produção.
Encerrar Electron e túnel, Ctrl+C no script da VPS para remover o
container descartável. Sem merge nem habilitação de produção.

## Lote D — refinamento candidato
Trava de interação entre painéis durante gravações, mensagens sanitizadas,
feedback de alteração após fechar painel, botões indisponíveis em produção,
aviso de laboratório, validade do desafio em tempo real, fechamento de
configuração e projeção send_empty fail-closed. Testes unitários adicionados.
Revogação permanece definitiva: usar desabilitação para pausa; rebind exige
política separada. Chat ID ainda manual, com instrução ao administrador;
descoberta automática depende de revisão do runtime do bot. Não executado
nesta revisão. Sem alteração de flags de produção, sem merge.

## Lote D — resultados de regressão (30/12/2026)
Evidências fornecidas pelo operador: Electron 44784bb, npm test
108/108 aprovados, zero falhas/cancelamentos/skip/todo, 7438,78 ms.
Inclui projeção send_empty, expiração e mensagens sanitizadas,
sintaxe JSX. Warning MODULE_TYPELESS_PACKAGE_JSON não bloqueante.
API 4b572c7, harness PostgreSQL descartável com PROCESS_LAB=1,
ENROLLMENT_LAB=1 e FINAL_LAB=1, duração 1m18s, migrations 001–059,
isolamento peer, contratos SQL e integração HTTP/broker/polling.
Marcadores:
- MKM_ENROLLMENT_BROKER_READY
- MKM_ENROLLMENT_SOCKET_DENIED_OK
- MKM_ENROLLMENT_HTTP_LIFECYCLE_OK
- MKM_ENROLLMENT_TELEGRAM_POLL_OK
- MKM_ENROLLMENT_EARLY_RENEW_DENIED_OK
- MKM_ENROLLMENT_RENEWAL_AND_REVOKE_POLICY_OK
- MKM_NOTIFICATION_FINAL_LAB_OK
- MKM_NOTIFICATION_ENROLLMENT_INTEGRATION_OK
- MKM_NOTIFICATION_PROCESS_LAB_OK

Regressão solicitada aprovada. Renovação exercitada com expiração
acelerada e limpeza de buckets exclusivamente no container, não
teste de cooldown em tempo real. Homologação C.3.2 anterior 20/20
permanece válida para as revisões ali registradas; alterações
visuais/comportamentais do Lote D ainda não exercitadas ao vivo.
Suíte npm test completa da API não foi executada nesta rodada.
Pendente confirmação visual final do Electron, revisão operacional,
systemd definitivo, credenciais e provedores reais, política futura
de rebind e descoberta de Chat ID. Sem merge ou liberação produtiva.

## 12.8.4/5 — homologação com canais reais
Mantido o mesmo túnel SSH e npm run dev:notifications-lab. Instruções
visuais agora distinguem laboratório real e simulado. Para o real,
parear chat privado por nonce no terminal VPS, enviar /start normal,
copiar Chat ID, solicitar desafio, confirmar na conversa e atualizar.
E-mail: usar somente endereço autorizado pelo operador, confirmar código
recebido, habilitar destinatários, autorizar enrollment-lab e alertas
urgentes. Operador injeta incidente e recuperação sintéticos na base
isolada; conferir alertas reais e histórico. Nenhuma mudança nos contratos
IPC, URL, gates ou perfil de produção. Testes Electron ainda pendentes.

### Homologação integrada real — 30/12/2026
Operador confirmou sucesso integral do tutorial na interface, vinculação
Telegram/e-mail, configuração e recebimento dos quatro alertas reais
(indisponibilidade e recuperação em ambos os canais). API f13c045,
Electron candidato 6ea5fe3; laboratório 12m31s. Guarda de configuração
bloqueou geração até correção pelo operador, depois captura e entrega
aprovadas em ambos os canais. Sem captura independente do histórico na
interface; nenhum dado sensível registrado. Resumo diário não forçado
nesta rodada. Perfil lab, npm run dev e gates de produção preservados.

### 12.8.6 — regressão final aprovada (31/12/2026)
Operador executou npm test em 6ed9ad8: 108/108 aprovados, zero falhas,
zero skips/cancelamentos/todo, 6072,253414 ms. git diff --check sem saída.
Warning MODULE_TYPELESS_PACKAGE_JSON não bloqueante. API 092d2da:
seis grupos consolidados PASS, incluindo encerramento do relay.
Homologação de desenvolvimento concluída; não houve build, merge ou
deploy. Liberação fora do perfil lab permanece tarefa da etapa 12.9.
