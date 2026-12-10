# Etapa 10 — Gateway administrativo: fechamento do Desktop

**Data:** 10/12/2026. **Estado:** cenários 10.1–10.6 homologados em laboratório, regressão 10.7 aprovada no escopo de laboratório. Não é lançamento comercial.

## Entregas

- Main Process estabelece túnel TCP loopback efêmero, listener de uso único, WebSocket autenticado, sem redirecionamentos nem fallback de ambiente; cap de 16 túneis/preparações. WinBox recebe só o destino, usuário autentica no cliente nativo. OpenSSH via PTY valida pin RSA antes de autenticar; senha ou chave pessoal do técnico.
- Conexões lista inventário completo, usa monitoramento da VPS para gerenciados, abre WinBox e nova aba SSH com usuário digitado, sem DevTools. Limite de seis abas preservado. Status observado não é autorização de gateway nem prova de porta aberta; erros diferentes de online/offline ainda aparecem como sem dados.
- Retirado login automático legado: launcher não consulta endpoint de credenciais. API 034 desativa endpoint e bloqueia senha no inventário; credenciais técnicas de monitoramento continuam separadas.
- Login/restore/logout exigem janela/frame confiável; troca de identidade revoga acessos locais. Gate serializa operações de sessão e vincula retries à época original. Cancelamento, fechamento da janela e logout encerram PTYs, listeners, clientes nativos gerenciados e túneis.
- Sessões SaaS persistidas para restauração ao fechar a aplicação; logout explícito revoga a sessão remota quando confirmado. Não confundir fechar com logout. Não há auditoria de conteúdo de terminal, nem gravação intencional de senha humana pelo MKM.

## Evidências

| Cenário | Resultado observado |
|---|---|
| 10.3/10.4 | WinBox manual e SSH por chave e por senha no LAB-FINAL |
| 10.5A | Interface integrada aprovada, 67/67 testes iniciais; correções de JSX/teste de parser aplicadas |
| 10.5B | Migration 034 homologada no backend físico, coleta REST preservada |
| 10.6A | Revogação central simultânea, sessões 11/12; novos acessos negados até restauração |
| 10.6B | 71/71 testes gateway/terminal, sessões 15–18 fechadas ao sair e fechar app; pin divergente rejeitado antes da autenticação, sessão de teste SaaS revogada (gateway 19) |

Ver [histórico detalhado](gateway-administrativo-etapa-10-electron.md). Correção aecbc05 torna close tardio pós-logout idempotente sem permitir ação de janela revogada. Pendente validação final. Warning MODULE_TYPELESS_PACKAGE_JSON conhecido; não alterar tipo global de módulos por isso.

## Regressão e merge

No worktree Mint, fechar aplicativo anterior, atualizar branch, confirmar HEAD remoto e diff limpo. Executar todos os arquivos *.test.js/mjs/cjs na pasta tests; não executar probes físicos interativos como testes unitários. Iniciar npm run dev com MKM_API_ENV=lab, MKM_GATEWAY_NATIVE_LAB=1 e MKM_GATEWAY_SSH_LAB=1, usando encaminhamento SSH local já existente para a API. Conferir login/restauração, páginas, abrir SSH e realizar logout, observando ausência de log terminal:close. Não é necessário repetir revogação central ou pin negativo já comprovados. Manter build e empacotamento fora desta etapa (preferência de desenvolvimento até MVP). Registrar SHA, totais e resultado visual antes de aprovar PR para main; backend também precisa concluir regressão. Não promover produção.

## Limites e pendências de promoção

Acesso gerenciado físico apenas LAB-FINAL id 3/reserva 4 em Linux/dev/lab, caminho do WinBox fixo para o ambiente do operador. Não é suporte multiplataforma. Sem fallback direto em lab. Gate ainda depende de estação confiável: outro processo local pode disputar listener loopback; WinBox não tem pin de host independente do MKM. Senha SSH digitada passa por PTY/IPC em memória; cache nativo externo deve ser tratado pelo operador. Legado direto fora de lab não possui revogação central. Revisar dependências (auditoria anterior registrou 13 alertas de desenvolvimento, zero em omit=dev; não equivale a estado atual), empacotamento, segurança local, escopo real, observabilidade e revisão de credenciais/backup históricos antes da promoção. Não habilitar flags de produção por este merge.

Regressão final ainda não executada; atualizar recibos e documentação após evidência.

## Regressão final do Mint — evidências recebidas em 10/12/2026

O operador informou atualização sem novos commits (Already up to date;
HEAD remoto do PR naquele momento c36c4c317d57afab34d46b92d5b7793788cc95bc).
Suíte completa: 97/97 aprovados, zero falhas, cancelamentos ou skips.
Main e preload compilados, servidor renderer e Electron iniciados em
modo dev. Capturas mostram Dashboard com um equipamento operacional
online e zero incidentes ativos; inventário com LAB-FINAL gerenciado
e LAB-ELECTRON arquivado; Conexões com LAB-FINAL online e botões
habilitados, LAB-ELECTRON sem dados e botões desabilitados; Monitoramento
online com coleta pela VPS; Terminal inicial sem sessões; Minha VPS
com acesso restrito. O código da rota GET /vps/status exige allowlist
VPS_STATUS_USER_IDS e retorna 403 quando usuário não autorizado.
A tela de restrição é coerente com essa política; não alterar a allowlist
para esta homologação.

Regressão da API aprovada em 8bc8436, recibo 19 conferido, documentação
b01762e. Somados, 613 testes Node aprovados nos dois repositórios
(516 API + 97 Desktop; 8 skips API). Runtime/SQL adicionais separados.

As capturas não comprovam nova sessão SSH seguida de logout, e a saída
termina na inicialização do Electron. Falta somente confirmar com o
operador o resultado específico da correção aecbc05: abrir SSH,
efetuar logout com sessão aberta, conferir encerramento e ausência
do log terminal:close. Não repetir suíte, VPS ou provas físicas
anteriores. Ambos PRs permanecem em rascunho até essa confirmação.

### Confirmação final do logout

Em 10/12/2026, após a regressão completa de 97/97 casos e a
inspeção visual, o operador confirmou que o erro terminal:close
não reapareceu na verificação solicitada de logout com SSH aberto.
O terminal permaneceu sem novo erro após "starting electron app...".
A prova física anterior de encerramento dos sockets continua sendo
a evidência de transporte; nesta confirmação não foram coletados
novos recibos SQL. Correção aecbc05 aceita. Não há novos testes
obrigatórios para o merge de laboratório. Revisão funcional
homologada c36c4c317d57afab34d46b92d5b7793788cc95bc; comparação
com 038ab1b confirmou apenas documentação alterada.
