# Terminal integrado — etapa 1

Branch feature/integrated-terminal, base 768e62a.
A rota /terminal abre uma sessão local explícita, em pasta pessoal,
com xterm.js e FitAddon no Renderer e node-pty no Main. Dependências
instaladas pelo desenvolvedor localmente: @xterm/xterm, @xterm/addon-fit,
node-pty; package.json e lockfile deverão ser commitados juntos após
validar a instalação. Recompilar para Electron com electron-rebuild
se necessário. O código não altera API ou PostgreSQL.

Sessão única por janela, sem persistência ao navegar nesta primeira etapa.
IPC verifica janela registrada, frame principal, URL e login/restauração
bem-sucedidos; logout revoga acesso imediatamente. Fecha PTY ao desmontar
página, sair, fechar janela, perder processo renderer ou navegar documento.
O shell tem permissões do usuário local; não é sandbox e processos
deliberadamente desacoplados podem sobreviver. Não injeta tokens nem
credenciais, herda conjunto limitado de variáveis de ambiente, não registra
entrada/saída do terminal. Não modifica shell profiles. Limita dimensões,
tamanho de entrada e saída pendente; pausa/retoma PTY com ACK do renderer.
O limite não equivale a isolamento de um renderer comprometido.

Validação: node --test tests/terminal/*.test.mjs e npm run dev.
Abrir Terminal, Iniciar, executar pwd, ls --color=auto, cd /tmp,
ping 127.0.0.1, Ctrl+C, resize, exit e nova sessão. Verificar sair da
página e logout. Linux Mint é o primeiro alvo; Windows/macOS e
empacotamento ainda não homologados. SSH, múltiplas abas persistentes,
diagnósticos rápidos e MKM CLI serão etapas posteriores.

## Etapa 2 — múltiplas sessões persistentes

Etapa 1 aprovada funcionalmente pelo desenvolvedor no Linux Mint;
dependências e lockfile versionados em df6f3ac. A rota /terminal agora
é atendida pelo MainLayout autenticado: a página fica montada e oculta
fora da rota, sem mover ou recriar os emuladores. Cada aba mantém PTY,
diretório, scrollback e entrada próprios, inclusive ao navegar pelas
demais páginas. Sessões ocultas continuam processando saída e ACKs;
resize e foco só ocorrem quando visíveis. Não há persistência em disco,
recuperação após reload, logout, encerramento ou falha do renderer.
Os limites são 6 abas por janela (incluindo encerradas) e 12 PTYs
simultâneos na aplicação, com validação adicional no Main.

Ações: nova sessão, alternância, lápis ou duplo clique para renomear
(Enter confirma, Escape cancela), limpar saída via Xterm.clear (não
executa comando nem cancela processo), maximizar/restaurar, X para
encerrar aba e lixeira com confirmação para encerrar todas. Saída
natural mantém a aba legível até fechamento. O Main mantém as
proteções IPC, ambiente limitado e cleanup da etapa anterior.
Processos deliberadamente desacoplados do PTY podem sobreviver.
Sem novas dependências, mudanças da API ou PostgreSQL.

Validação: node --test tests/terminal/*.test.mjs (9 testes esperados)
e npm run dev. Abrir duas abas, deixar ping contínuo em uma, trocar
para a outra e navegar ao Dashboard; retornar e verificar saída nova
e diretório preservado. Renomear, limpar, maximizar/restaurar, encerrar
uma aba sem interromper a outra, encerrar todas e verificar logout.
Testes novos usam PTYs falsos e estado puro, não substituem validação
real da interface. Windows/macOS e empacotamento ainda pendentes.
