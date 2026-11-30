# Diário de Desenvolvimento — 29/11/2026

## Resumo do dia

Hoje concluímos uma das mudanças arquiteturais mais importantes do Mikrotik Manager: a aplicação desktop deixou de utilizar o SQLite local como fonte de dados e passou a operar por meio de chamadas à API HTTPS, que utiliza o PostgreSQL hospedado na VPS como banco de dados oficial.

Também finalizamos e validamos o fluxo de autenticação da aplicação, a comunicação segura com a API, a recuperação de credenciais dos MikroTiks para abertura automática do WinBox e a infraestrutura HTTPS do servidor.

O resultado é uma arquitetura centralizada, com os dados persistidos no servidor e a aplicação desktop atuando como cliente da API.

---

## 1. Infraestrutura da VPS e HTTPS

Foi preparada a infraestrutura HTTPS para a API hospedada na VPS.

### Configuração realizada

- API Node.js/Fastify executando como serviço `mikrotik-api.service`.
- API escutando somente em `127.0.0.1:3000`.
- Nginx configurado como proxy reverso, encaminhando as requisições HTTPS para a API local.
- HTTPS disponível na porta 443.
- Porta 80 utilizada para o desafio ACME e redirecionamento para HTTPS.
- Firewall UFW configurado para permitir as portas 80 e 443.
- Certificado Let's Encrypt emitido para o endereço IP `162.35.42.197`.
- Certbot instalado por Snap.
- Renovação automática configurada por meio do timer do Certbot.
- Deploy hook criado para validar a configuração do Nginx e recarregá-lo após a renovação do certificado.

### Validações

- `https://162.35.42.197/health` respondeu com HTTP 200 e indicou conexão com o banco de dados.
- A rota protegida `/equipments`, quando acessada sem token, respondeu HTTP 401.
- O certificado foi validado sem necessidade de ignorar erros TLS.

A infraestrutura HTTPS ficou operacional, incluindo o mecanismo de renovação automática do certificado de curta duração.

---

## 2. Autenticação da aplicação desktop

Foi concluída a integração da autenticação entre o Electron e a API.

### Componentes implementados

Foram criados ou atualizados, entre outros, os seguintes arquivos:

- `src/main/services/apiClient.js`
- `src/main/security/authSessionService.js`
- `src/main/ipc/authHandlers.js`
- `src/main/index.js`
- `src/preload/index.js`
- `src/renderer/src/pages/Login.jsx`
- `src/renderer/src/App.jsx`
- `src/renderer/src/layouts/MainLayout.jsx`
- `src/renderer/src/components/Sidebar.jsx`

### Funcionamento

- Login realizado pela API através de `POST /auth/login`.
- Renovação de sessão por `POST /auth/refresh`.
- Encerramento de sessão por `POST /auth/logout`.
- Restauração da sessão ao abrir novamente a aplicação.
- Access token e refresh token armazenados com proteção do Electron `safeStorage`.
- Arquivo de sessão salvo no diretório de dados do usuário do Electron.
- Renovação de token tratada no processo principal do Electron.
- Proteção das rotas da aplicação conforme o estado da autenticação.
- Logout integrado à interface.

O `safeStorage` foi validado no Linux Mint com backend `gnome_libsecret` e armazenamento seguro disponível.

Também foi implementada uma proteção contra chamadas simultâneas de restauração de sessão, evitando duplicidade causada pelo React Strict Mode.

### Validações realizadas

- Login realizado com sucesso.
- Sessão restaurada após fechar e abrir novamente a aplicação.
- Logout realizado com sucesso.
- Fluxo de autenticação integrado à interface.

A tela de Login foi finalizada e aprovada. Seu design deve ser preservado em futuras alterações, salvo solicitação expressa.

---

## 3. API e PostgreSQL como fonte oficial dos equipamentos

A API passou a ser a camada oficial de acesso aos dados dos MikroTiks.

### CRUD de equipamentos

Foram implementadas e integradas as operações:

- `GET /equipments` — listar equipamentos.
- `GET /equipments/:id` — consultar um equipamento.
- `POST /equipments` — cadastrar equipamento.
- `PUT /equipments/:id` — atualizar equipamento.
- `DELETE /equipments/:id` — excluir equipamento.

A aplicação desktop passou a consumir essas rotas autenticadas em vez de consultar diretamente um banco SQLite local.

### Proteção das credenciais

As senhas dos equipamentos são criptografadas no servidor utilizando AES-256-GCM.

A chave de criptografia é fornecida à API por meio da variável de ambiente `EQUIPMENT_ENCRYPTION_KEY`, em formato Base64, representando uma chave de 32 bytes.

As listagens de equipamentos não retornam senhas.

Foi implementada também a rota autenticada:

- `GET /equipments/:id/credentials`

Essa rota recupera as credenciais do equipamento específico e descriptografa a senha no servidor para uso pelo processo principal do Electron. A senha não é enviada à interface React.

---

## 4. Integração do Electron com a API

Foi criada a camada de comunicação autenticada:

- `src/main/services/authenticatedApiClient.js`

Essa camada utiliza o cliente de API e os serviços de sessão para:

- Obter o access token atual.
- Realizar chamadas autenticadas.
- Identificar respostas HTTP 401.
- Renovar a sessão quando necessário.
- Repetir a requisição original uma única vez após a renovação.

Os handlers de equipamentos foram atualizados para executar o CRUD pela API:

- `src/main/ipc/equipmentHandlers.js`

O fluxo de conectividade também foi migrado:

- `src/main/ipc/connectivityHandlers.js`

A lista de equipamentos utilizada na tela de conexões agora vem do PostgreSQL por meio da API. As verificações de conectividade continuam sendo realizadas localmente pelo Electron, incluindo testes de ping e TCP, com limite de concorrência.

---

## 5. Integração com WinBox

O serviço de WinBox foi atualizado:

- `src/main/services/winboxService.js`

O fluxo passou a funcionar da seguinte maneira:

1. A aplicação solicita a abertura da conexão para um equipamento.
2. O processo principal do Electron consulta a API autenticada.
3. A API recupera e descriptografa as credenciais armazenadas no PostgreSQL.
4. O Electron recebe as credenciais necessárias.
5. O WinBox é iniciado automaticamente com os dados do equipamento.

O caminho temporário utilizado para o executável durante os testes foi:

`/home/gabriel/Área de trabalho/WinBox`

A senha permanece fora do renderer e não é incluída nas listagens comuns de equipamentos.

### Teste funcional

Foi utilizado um equipamento de teste com endereço `10.10.0.2`, acessível pelo túnel VPN.

O equipamento apareceu corretamente na tela de conexões e a abertura automática do WinBox funcionou com o usuário e a senha cadastrados no sistema.

---

## 6. Migração e abandono definitivo do SQLite

Com o CRUD remoto, a persistência e a conexão pelo WinBox validados, iniciamos a remoção do SQLite legado.

Os registros existentes no SQLite eram dados de teste e não precisavam ser preservados.

### Arquivos legados removidos

- `src/main/database/connection.js`
- `src/main/database/equipmentRepository.js`
- `src/main/security/credentialService.js`
- `src/main/ipc/securityHandlers.js`

As referências à inicialização do banco local foram removidas de:

- `src/main/index.js`

A dependência `better-sqlite3` foi desinstalada, atualizando:

- `package.json`
- `package-lock.json`

A referência restante ao handler `security:status`, que estava exposta no preload sem consumidores no renderer, também foi removida de:

- `src/preload/index.js`

### Validação da migração antes da limpeza

O usuário confirmou que:

- A aplicação abriu normalmente utilizando a API.
- A tela de equipamentos iniciou vazia, refletindo os dados do PostgreSQL.
- O CRUD completo funcionou.
- Os dados permaneceram salvos após fechar e reabrir a aplicação.
- O equipamento de teste apareceu na tela de conexões.
- A conectividade foi identificada corretamente.
- O WinBox abriu automaticamente com as credenciais cadastradas.

### Resultado

O SQLite foi oficialmente aposentado como fonte de dados da aplicação.

A aplicação desktop agora trabalha com os equipamentos exclusivamente por chamadas autenticadas à API HTTPS, e o PostgreSQL hospedado na VPS é a fonte oficial dos dados.

---

## 7. Estado do Git ao final do trabalho

Antes da conclusão da limpeza, o estado local do Git apresentava as seguintes alterações:

- `package-lock.json` — modificado.
- `package.json` — modificado.
- `src/main/database/connection.js` — removido.
- `src/main/database/equipmentRepository.js` — removido.
- `src/main/index.js` — modificado.
- `src/main/ipc/connectivityHandlers.js` — modificado.
- `src/main/ipc/equipmentHandlers.js` — modificado.
- `src/main/ipc/securityHandlers.js` — removido.
- `src/main/security/credentialService.js` — removido.
- `src/main/services/winboxService.js` — modificado.
- `src/main/services/authenticatedApiClient.js` — criado.

A última busca por referências antigas ao SQLite e aos handlers removidos não apresentou ocorrências após a limpeza do preload.

**Observação:** o commit deve ser realizado no repositório local após a validação final. Não foi realizado push para o GitHub neste registro.

---

## 8. Arquitetura atual

O fluxo principal da aplicação ficou assim:

```text
┌──────────────────────────────┐
│       React Renderer         │
│                              │
│  Login / Equipamentos        │
│  Conexões / Interface        │
└──────────────┬───────────────┘
               │ IPC
┌──────────────▼───────────────┐
│       Electron Main          │
│                              │
│  Sessão e tokens             │
│  Cliente HTTP autenticado    │
│  Verificação de conectividade│
│  Integração com WinBox       │
└──────────────┬───────────────┘
               │ HTTPS
┌──────────────▼───────────────┐
│       Nginx / VPS            │
│                              │
│  Proxy reverso TLS           │
└──────────────┬───────────────┘
               │ HTTP local
┌──────────────▼───────────────┐
│       API Fastify            │
│                              │
│  Autenticação                │
│  CRUD de equipamentos        │
│  Criptografia de credenciais │
└──────────────┬───────────────┘
               │
┌──────────────▼───────────────┐
│       PostgreSQL             │
│                              │
│  Banco de dados oficial      │
└──────────────────────────────┘
```

---

## 9. Próximas direções

Com a migração concluída, a base arquitetural está preparada para concentrar os próximos trabalhos no desenvolvimento de funcionalidades.

Direções naturais para as próximas etapas:

- Evoluir a tela de equipamentos e suas funcionalidades.
- Evoluir a tela de conexões e os recursos de gerenciamento dos MikroTiks.
- Desenvolver novas operações da API conforme as necessidades da interface.
- Aprimorar auditoria, permissões e gestão de usuários.
- Preparar configurações definitivas para distribuição da aplicação desktop.
- Revisar o caminho do executável WinBox para os ambientes de distribuição.

Esses itens são direções futuras, não tarefas declaradas como concluídas neste dia.

---

## Encerramento

O dia 29/11/2026 marca a conclusão da transição do Mikrotik Manager de uma aplicação dependente de banco local para uma arquitetura centralizada em API HTTPS e PostgreSQL.

A autenticação, a persistência remota, o CRUD, a conectividade e a abertura automática do WinBox foram integrados e testados.

**Marco concluído: SQLite removido; API HTTPS e PostgreSQL passam a sustentar oficialmente os dados da aplicação.**
