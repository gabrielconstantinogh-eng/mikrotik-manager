# Sincronização do monitoramento — 07/12/2026

## Contexto

O backend passou a verificar disponibilidade com alvo de 10 segundos e despacho a cada 2 segundos. No reboot de laboratório, o estado voltou a online às 22:20:57.968 UTC e a coleta de recursos ocorreu às 22:21:16.355 UTC. O Desktop ainda consultava a cada 30 segundos.

## Alterações

- Dashboard: resumo de disponibilidade a cada 5 segundos; incidentes abertos e recentes continuam a cada 30 segundos.
- Visão geral do monitoramento: 5 segundos.
- Detalhe de recursos do equipamento: 5 segundos, usando o endpoint existente que retorna estado e últimas métricas juntos. Não separa consultas de hardware e estado nesta revisão.
- Interfaces, WAN, WireGuard, histórico e Minha VPS: sem alteração.

Polling programado após a resposta, mantendo proteção contra sobreposição na mesma montagem, limpeza de timers e descarte de respostas obsoletas. Consultas leem dados persistidos; não disparam coleta no roteador nem acrescentam amostras ao histórico. O aumento de leituras (até seis vezes nas telas alteradas) precisa ser considerado no teste de carga. Não há garantia de atualização instantânea ou de latência máxima de cinco segundos.

A revisão complementar da API antecipa recursos após recuperação offline/online. O uptime exibido é o último valor observado; não é zerado artificialmente. Ainda pode haver uma janela entre recuperação e nova coleta.

## Roteiro original de homologação

Executar npm run dev no Linux Mint, verificar Dashboard e monitoramento e repetir reboot controlado. Comparar horários do backend, atualização visual de estado e nova amostra de recursos. Confirmar navegação, ausência de erros e funcionamento dos demais módulos. Não executar build nesta etapa. Nenhum teste visual foi executado pelo assistente.

## Homologação no Linux Mint — 07/12/2026

O desenvolvedor confirmou que a interface atualizou como esperado após
o segundo reboot controlado, utilizando a revisão c9c729c do Desktop
e cd754bf da API. O backend registrou a transição online -> offline
às 22:33:07.750 UTC e offline -> online às 22:33:32.197 UTC.
A nova coleta de recursos foi concluída às 22:33:33.957 UTC,
1,760 s após a recuperação, contra 18,387 s no ensaio anterior.
A redução observada no intervalo backend foi de 90,4%.

A suíte da API reportou 280 testes, 279 aprovados, zero falhas e um
ignorado (integração PostgreSQL descartável). Os tempos acima medem
logs do backend, não a latência visual do Electron. A confirmação da
interface foi qualitativa, pelo desenvolvedor, sem cronometração nem
teste automatizado de UI pelo assistente.

A funcionalidade está aprovada no laboratório. Permanece pendente o
benchmark de carga com múltiplos equipamentos e usuários, considerando
as consultas de leitura a cada 5 s. Não há comprovação de capacidade
de produção para 100 equipamentos. A integração segue em modo de
desenvolvimento, sem exigência de build nesta etapa.

## Validação visual complementar — 07/12/2026

Com o journal da VPS e o Electron lado a lado, o desenvolvedor efetuou
novo reboot pelo WinBox e observou atraso visual de aproximadamente 1 s
na atualização do estado offline e dos valores de hardware em relação
aos logs. No backend, offline às 22:42:28.211 UTC, recursos coletados às
22:42:48.032 UTC e online às 22:42:48.316 UTC. A WAN e o WireGuard
retomaram as coletas às 22:43:01.377 e 22:43:04.431 UTC, respectivamente.
A suíte da API repetida nesta revisão apresentou 279 aprovações, zero
falhas e um teste ignorado em 5,99 s.

O atraso de cerca de 1 s é uma estimativa visual do desenvolvedor, não
uma medição instrumentada ou garantia. O polling continua em 5 s após
cada resposta nas telas alteradas. Não houve mudança de código nesta
revisão documental. O benchmark sob carga permanece pendente.

## Complemento de 08/12/2026

API throughput V2 consolidada na main em 2d2fc92, implantação
relatada bem-sucedida. Os benchmarks posteriores são documentados
na API e no simulador: 100 dispositivos simulados e três leitores
internos do overview, não três sessões HTTP/Electron reais. As metas
de cadência foram excedidas nos cenários de filiais e falhas;
não houve homologação comercial completa. Polling do Desktop não
foi alterado durante a implementação do Terminal. Consultas MKM
são sob demanda e não disparam novas coletas.
