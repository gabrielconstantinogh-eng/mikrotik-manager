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

## Homologação pendente

Executar npm run dev no Linux Mint, verificar Dashboard e monitoramento e repetir reboot controlado. Comparar horários do backend, atualização visual de estado e nova amostra de recursos. Confirmar navegação, ausência de erros e funcionamento dos demais módulos. Não executar build nesta etapa. Nenhum teste visual foi executado pelo assistente.
