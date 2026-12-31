# 12.9.5 — prévia produtiva somente leitura
MKM_API_ENV=production MKM_NOTIFICATION_PRIMARY_READ=1 npm run dev
(ou prefixar npm run dev:primary para preservar flags administrativas).
Somente ambiente dev, origem HTTPS fixa, cinco operações GET.
Flags lab não habilitam escrita na produção; pacote distribuível
continua bloqueado. IPC mantém origem, sessão, limites e projeção.
Interface distingue prévia produtiva do laboratório; nenhuma
vinculação ou alteração. API deve liberar leitura independentemente,
com autenticação e contratos SQL. Homologação pendente.
