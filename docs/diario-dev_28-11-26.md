# MikroTik Manager — Diário de desenvolvimento

> **Data do registro:** 28/11/2026  
> **Escopo:** automação de abertura do WinBox, acompanhamento do encerramento do processo e planejamento da futura arquitetura centralizada.

Este registro documenta o trabalho realizado nesta etapa, as decisões técnicas, os arquivos envolvidos, os testes confirmados pelo usuário e os próximos passos. O objetivo é manter a continuidade do desenvolvimento sem misturar a automação do WinBox com a futura migração da infraestrutura de dados.

---

## 1. Objetivo desta etapa

Concluir a integração entre o MikroTik Manager e o WinBox nativo, permitindo que o usuário abra uma sessão diretamente a partir da página **Conexões**, sem precisar abrir um terminal ou digitar manualmente os dados de acesso.

Também foi realizado um pequeno refinamento de experiência: as mensagens de sucesso e erro devem acompanhar o ciclo de vida da tentativa de conexão, em vez de permanecer indefinidamente na interface.

Ao final, o usuário confirmou que a abertura automática e os ajustes de mensagens funcionaram corretamente.

## 2. Branch de trabalho

Foi criada uma branch específica para esta funcionalidade:

```bash
git switch -c feature/winbox-auto-connect
```

Resultado confirmado:

```text
Switched to a new branch 'feature/winbox-auto-connect'
```

A branch foi criada a partir da `main`, para manter o trabalho de automação isolado e facilitar sua revisão e integração futura.

**Estado do commit:** o commit local ainda deve ser realizado pelo usuário. As instruções estão na seção 10 deste documento.

---

## 3. Investigação do WinBox 4.5

Foi investigado o comportamento da versão nativa do WinBox 4.5 no Linux.

O executável utilizado nos testes está temporariamente localizado em:

```text
/home/gabriel/Área de trabalho/WinBox
```

A verificação do arquivo indicou que se trata de um executável ELF 64-bit para Linux, com permissão de execução.

O comando de ajuda do WinBox apresentou a seguinte forma de uso:

```text
Usage: WinBox [options] connect-to username password workspace
```

Também foi testada a abertura direta com endereço, usuário, senha e workspace. O WinBox autenticou corretamente e apresentou o ambiente de gerenciamento do MikroTik.

A opção de passar as credenciais pela linha de comando foi utilizada para implementar a conexão automática.

### Decisão sobre a tela de login

Foi considerada a possibilidade de esconder a janela do WinBox durante a autenticação e mostrá-la somente após o login.

A documentação consultada não confirmou uma opção oficial e confiável para esse comportamento. Como a tela de login permanece visível por pouco tempo, foi decidido manter a abertura atual, sem tentar ocultar a janela.

Essa decisão evita adicionar mecanismos frágeis de manipulação de janelas ou dependências externas.

---

## 4. Arquitetura da abertura automática

O fluxo implementado mantém as credenciais fora do React:

```text
Página Conexões (React)
        |
        | envia somente o ID do equipamento
        v
API exposta pelo preload
        |
        v
IPC do Electron
        |
        v
Handler no processo principal
        |
        v
winboxService
        |
        +--> consulta os dados e a senha criptografada no SQLite
        |
        +--> descriptografa a senha em memória
        |
        +--> inicia o executável nativo do WinBox
```

A interface não recebe a senha. O renderer solicita a abertura informando apenas o identificador do equipamento.

### 4.1 Consulta das credenciais

Foi adicionada ao repositório de equipamentos a função:

```js
getEquipmentCredentials(id)
```

Ela consulta internamente os campos necessários para iniciar a conexão, incluindo `password_encrypted`.

Essa função é utilizada pelo processo principal e não deve ser exposta diretamente ao renderer.

### 4.2 Serviço de abertura do WinBox

Foi criado:

```text
src/main/services/winboxService.js
```

Responsabilidades:

- validar o ID do equipamento;
- consultar os dados de conexão;
- verificar se existe senha cadastrada;
- verificar se o executável WinBox existe e possui permissão de execução;
- descriptografar a senha em memória usando o serviço de credenciais existente;
- montar o destino com host e porta;
- iniciar o WinBox com `child_process.spawn`;
- não utilizar shell;
- ignorar a saída padrão e a saída de erro do processo;
- desvincular o processo do ciclo de vida da aplicação após iniciá-lo.

O executável está com caminho fixo apenas para os testes atuais. Futuramente, o caminho deverá ser configurável pelo usuário na página Configurações.

### 4.3 Handler IPC

Foi criado:

```text
src/main/ipc/winboxHandlers.js
```

O handler recebe a solicitação `winbox:open` e encaminha o ID para o serviço de abertura.

### 4.4 Registro no processo principal

O arquivo:

```text
src/main/index.js
```

foi atualizado para importar e registrar `registerWinBoxHandlers()` após a inicialização do banco de dados, junto dos demais handlers da aplicação.

### 4.5 API do preload

O arquivo:

```text
src/preload/index.js
```

foi atualizado para expor a operação controlada:

```js
window.api.winbox.open(equipmentId)
```

A interface não recebe acesso direto ao processo de criação de processos do sistema operacional.

---

## 5. Segurança e limites conhecidos

A implementação preserva a separação entre renderer e processo principal:

- a senha não é enviada pelo React;
- a senha não é retornada pela API IPC;
- a senha não é gravada em arquivo temporário;
- o serviço não registra a senha em logs;
- a senha criptografada permanece no SQLite local;
- a descriptografia ocorre em memória no processo principal;
- o WinBox é iniciado diretamente, sem abrir um terminal visível.

### Limitação importante da linha de comando

O WinBox recebe a senha como argumento de linha de comando. Consequentemente, durante a inicialização, ela pode ser observável por ferramentas de inspeção de processos do sistema operacional, como `ps` ou `/proc/<PID>/cmdline` no Linux.

A implementação reduz a exposição dentro do próprio MikroTik Manager, mas não elimina essa limitação do mecanismo de autenticação por linha de comando do WinBox.

Não foi implementada limpeza artificial de histórico ou cache, pois isso não resolveria a exposição dos argumentos do processo.

---

## 6. Acompanhamento do encerramento do WinBox

Após a primeira implementação, foi solicitado um refinamento das mensagens exibidas na página Conexões.

Comportamento desejado:

- mensagem de sucesso visível enquanto a sessão do WinBox estiver aberta;
- mensagem de sucesso removida quando o processo do WinBox encerrar;
- mensagem de erro removida automaticamente após cinco segundos;
- nova tentativa de conexão limpa a mensagem anterior.

### 6.1 Identificação de sessão

O serviço `winboxService.js` passou a gerar um identificador exclusivo por abertura, utilizando `randomUUID()`.

A função `openWinBox` recebe um callback para notificar o encerramento do processo. O evento `close` do processo filho dispara esse callback com o identificador da sessão.

O retorno da abertura contém:

```js
{
  success: true,
  sessionId
}
```

O identificador permite que a interface remova somente a mensagem correspondente à sessão encerrada.

### 6.2 Notificação IPC de encerramento

O handler `winboxHandlers.js` acompanha o encerramento e envia o evento:

```text
winbox:closed
```

A notificação é enviada ao renderer que solicitou a abertura, desde que o `webContents` ainda exista.

### 6.3 Listener no preload

Foi adicionada à API `window.api.winbox` a função:

```js
onClosed(callback)
```

Ela registra o listener IPC e devolve uma função de cancelamento, permitindo que a página remova o listener quando for desmontada.

### 6.4 Comportamento na página Conexões

Arquivo alterado:

```text
src/renderer/src/pages/Conexoes.jsx
```

A função `handleConnect` passou a:

- limpar um temporizador de mensagem anterior;
- limpar a mensagem existente antes de iniciar nova tentativa;
- solicitar a abertura do WinBox;
- guardar o `sessionId` retornado;
- mostrar a mensagem de sucesso associada à sessão;
- mostrar a mensagem de erro em caso de falha;
- remover a mensagem de erro após cinco segundos.

Um `useEffect` registra o listener `onClosed`. Quando recebe um evento, compara o `sessionId` com a mensagem atual e remove a mensagem somente se os identificadores forem iguais.

Na desmontagem da página, o efeito remove o listener e limpa eventual temporizador pendente.

O bloco visual das mensagens foi preservado, sem mudanças no design aprovado.

---

## 7. Arquivos envolvidos

### Processo principal

```text
src/main/database/equipmentRepository.js
src/main/services/winboxService.js
src/main/ipc/winboxHandlers.js
src/main/index.js
```

### Preload

```text
src/preload/index.js
```

### Renderer

```text
src/renderer/src/pages/Conexoes.jsx
```

O trabalho desta etapa está concentrado na integração com o WinBox e no feedback de conexão. A interface geral da aplicação foi preservada.

---

## 8. Testes e validação

O usuário confirmou que:

- o WinBox abriu automaticamente a partir da aplicação;
- o terminal permaneceu silencioso;
- a autenticação automática funcionou;
- a mensagem de sucesso apareceu corretamente;
- a mensagem foi removida quando o WinBox foi fechado;
- a mensagem de erro funcionou;
- a mensagem de erro desapareceu após o intervalo previsto;
- os ajustes foram concluídos sem necessidade de novas mudanças visuais.

O usuário informou que tudo funcionou e considerou a parte de Conexões finalizada.

---

## 9. Decisões registradas

1. Manter a abertura automática do WinBox pela linha de comando.
2. Não tentar esconder a tela de login do WinBox, pois ela permanece visível por pouco tempo e não foi identificada uma opção oficial confiável para isso.
3. Manter o terminal silencioso, com `stdio: 'ignore'` e `shell: false`.
4. Manter a senha fora do renderer.
5. Manter o caminho do executável fixo apenas temporariamente; futuramente, criar configuração para o usuário selecionar o executável.
6. Acompanhar o encerramento do processo WinBox para atualizar a interface.
7. Remover mensagens de erro após cinco segundos.
8. Considerar a etapa de integração do WinBox na página Conexões concluída, sem novas alterações planejadas neste momento.

---

## 10. Commit local da automação

Antes de realizar o commit, conferir a branch e os arquivos modificados:

```bash
git branch --show-current
git status --short
```

A branch esperada é:

```text
feature/winbox-auto-connect
```

Conferir o diff antes de adicionar os arquivos:

```bash
git diff
```

Se os arquivos modificados forem exclusivamente os relacionados à automação do WinBox, adicionar explicitamente:

```bash
git add \
  src/main/database/equipmentRepository.js \
  src/main/services/winboxService.js \
  src/main/ipc/winboxHandlers.js \
  src/main/index.js \
  src/preload/index.js \
  src/renderer/src/pages/Conexoes.jsx
```

Conferir o conteúdo que será incluído:

```bash
git diff --cached
```

Executar o commit:

```bash
git commit -m "feat: add automatic WinBox connection"
```

Por fim:

```bash
git status
git log -1 --oneline
```

**Importante:** se `git status` mostrar outros arquivos que não pertencem à automação, não adicioná-los automaticamente. Revisar cada alteração para manter o commit com escopo específico.

O diário de desenvolvimento deve ser adicionado em um commit documental separado, caso seja mantido dentro do repositório.

---

## 11. Próxima etapa: centralização dos dados na VPS

Antes de iniciar a implementação do monitoramento, foi discutida a possibilidade de centralizar os dados para que vários computadores dos técnicos utilizem os mesmos cadastros.

A proposta aprovada conceitualmente é:

```text
Computadores dos técnicos
        |
        | rede privada WireGuard
        v
VPS Ubuntu
        |
        v
API central do MikroTik Manager
        |
        v
PostgreSQL
```

### 11.1 Banco de dados

A recomendação inicial é migrar o armazenamento central para PostgreSQL, em vez de compartilhar diretamente o arquivo SQLite pela rede.

O SQLite local não deve ser simplesmente colocado em uma pasta compartilhada para vários computadores abrirem simultaneamente.

### 11.2 API central

Os clientes desktop deverão conversar com uma API hospedada na VPS. A API será responsável por autenticação, autorização e operações no banco.

Os computadores não deverão acessar o PostgreSQL diretamente.

### 11.3 WireGuard

A proposta é disponibilizar a API somente pela rede privada WireGuard, evitando expor o banco de dados à internet.

A conectividade entre a VPS e os equipamentos MikroTik também deverá ser confirmada antes de definir o futuro monitoramento centralizado.

### 11.4 Credenciais dos equipamentos

A implementação atual utiliza `safeStorage` do Electron e GNOME Libsecret, vinculados ao ambiente local.

Essa estratégia não é suficiente para compartilhar credenciais entre vários computadores.

Será necessário projetar um mecanismo central de criptografia de credenciais, com chave protegida no servidor, autenticação e autorização para acesso. A senha deverá continuar fora do renderer e não deverá ser armazenada em texto puro.

### 11.5 Ordem de implementação proposta

1. Preparar PostgreSQL na VPS.
2. Criar a API central do MikroTik Manager.
3. Implementar autenticação e permissões dos técnicos.
4. Migrar os cadastros locais para o banco central.
5. Adaptar o armazenamento seguro das credenciais.
6. Adaptar o Electron para consumir a API.
7. Testar o acesso simultâneo em dois ou mais computadores.
8. Implementar o monitoramento centralizado.

### 11.6 Questão pendente para o planejamento

Confirmar se todos os computadores dos técnicos já participam da rede WireGuard como peers da arquitetura hub and spoke ou se somente os roteadores MikroTik estão conectados à VPN.

Essa informação influencia a forma de disponibilizar a API com segurança.

**Nenhuma migração para PostgreSQL ou implementação da API central foi iniciada nesta etapa.** O planejamento foi aprovado conceitualmente, mas a arquitetura e os requisitos de rede ainda precisam ser confirmados.

---

## 12. Estado geral ao final de 28/11/2026

### Conexões e WinBox

- [x] Abrir o WinBox nativo automaticamente.
- [x] Passar endereço, usuário, senha e workspace.
- [x] Manter o terminal silencioso.
- [x] Manter a senha fora do renderer.
- [x] Detectar falha ao iniciar o executável.
- [x] Acompanhar o encerramento do processo WinBox.
- [x] Remover a mensagem de sucesso quando a sessão encerrar.
- [x] Remover a mensagem de erro após cinco segundos.
- [x] Validar o funcionamento com o usuário.
- [x] Considerar a etapa de Conexões finalizada.
- [ ] Realizar o commit local da automação na branch `feature/winbox-auto-connect`.

### Infraestrutura centralizada

- [x] Discutir e aprovar conceitualmente a arquitetura API + PostgreSQL na VPS.
- [x] Definir o WireGuard como caminho preferencial de acesso privado à API.
- [x] Identificar a necessidade de rever a estratégia de criptografia das credenciais.
- [ ] Confirmar quais computadores dos técnicos participam da rede WireGuard.
- [ ] Levantar a configuração atual da VPS e da rede.
- [ ] Definir a arquitetura técnica detalhada.
- [ ] Preparar PostgreSQL.
- [ ] Implementar API e autenticação.
- [ ] Planejar e executar a migração dos dados.
- [ ] Implementar monitoramento centralizado.

---

**Encerramento:** a integração automática com o WinBox foi concluída e validada pelo usuário. O próximo ciclo de desenvolvimento deverá tratar exclusivamente da arquitetura centralizada de dados e acesso multiusuário, antes de avançar para o monitoramento centralizado.
