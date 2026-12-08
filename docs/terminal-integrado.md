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
