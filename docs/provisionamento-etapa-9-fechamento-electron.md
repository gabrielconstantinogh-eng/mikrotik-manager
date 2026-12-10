# Etapa 9 — Fechamento da interface de equipamentos (Electron)

**Data:** 10/12/2026  
**Status:** homologação visual aprovada pelo operador; regressão geral, versionamento e revisão de merge pendentes no momento deste registro. Aplicação em modo de desenvolvimento, laboratório.

Este documento complementa `provisionamento-etapa-9-interface.md`, preservando os registros históricos das etapas anteriores. As pendências de matrícula e desprovisionamento descritas nas versões iniciais daquele documento foram superadas no laboratório durante esta etapa.

## 1. Organização da interface

A rota Equipamentos conserva duas abas internas, Cadastrados e Provisionamentos, sem nova entrada na sidebar. O inventário operacional exclui arquivados e isolados por padrão, permitindo visualizar histórico com o filtro correspondente. A edição fica restrita a metadados. Equipamentos gerenciados não oferecem acesso administrativo direto enquanto o gateway não estiver implementado.

Provisionamentos acompanha as seis etapas: Reserva, Peer, Túnel, Certificado, REST e Ativação. A emissão do certificado não é confirmação REST, e a confirmação REST não equivale à ativação independente. O técnico exporta o .rsc por diálogo nativo, importa pelo WinBox local e solicita Verificar e ativar quando a API confirma REST. O script contém credenciais: não compartilhar, não versionar e remover as cópias depois do uso. Em caso de falha, não reimportar automaticamente nem gerar outra reserva sem revisão.

## 2. Ciclo de vida na interface

- Desprovisionar solicita arquivamento ou exclusão permanente com confirmação textual vinculada à reserva e confirmação nativa. O envio do pedido não é conclusão.
- Arquivamento preserva histórico conforme a retenção e mantém o IP em quarentena. Exclusão permanente remove dados do banco ativo e pode liberar o IP após isolamento confirmado.
- Exportação do script de limpeza é uma operação opcional após isolamento confirmado pela API. Deve ser executada localmente, na reserva correta, após backup.
- Estados apresentados: Ativado, Desprovisionamento em andamento, Arquivado, Excluído permanentemente, Reserva encerrada e estados intermediários/erro do provisionamento.
- A matrícula SSH registrada indica elegibilidade de renovação, não garante timers ativos. Nenhuma credencial SSH privada é transferida para o Electron.

## 3. Refinamento final de UX

A consulta de desprovisionamento anteriormente ficava em estado local do cartão, e a atualização da página podia parar ao atingir estados terminais. O novo hook centraliza a atualização em um ciclo por página montada, com rotação dos estados de provisionamento e de ciclo de vida, intervalo de seis segundos após a resposta e lotes de até duas consultas por endpoint em cada ciclo. Mantém os limites IPC existentes. Não cria um timer por cartão. Uma atualização explícita pode priorizar determinada reserva.

A apresentação utiliza confirmação recente de ciclo de vida (até 90 s) e bloqueia ações destrutivas sem evidência atual. Os estados de ativação ainda exigem evidência recente e confirmação no backend. O componente deixa de inferir exclusão apenas pelo desaparecimento de um cadastro ou por um status local antigo. A situação de matrícula é atualizada sem clique obrigatório no botão de consulta.

A pesquisa considera nome, IP, descrição ou ID da reserva; filtros por situação separam ativas, pendentes e encerradas. Ambos operam somente sobre a página atual, com aviso explícito e contador de resultados. A paginação permanece de 10 reservas. O layout mantém a paleta escura, cartões, barra de etapas e padrões existentes.

Arquivos do incremento final:

- `src/renderer/src/features/provisioning/components/DecommissionActions.jsx`
- `src/renderer/src/features/provisioning/components/lifecyclePresentation.mjs`
- `src/renderer/src/features/provisioning/components/provisioningState.mjs`
- `src/renderer/src/features/provisioning/hooks/useProvisioning.js`
- `src/renderer/src/features/provisioning/pages/Provisionamentos.jsx`
- `tests/provisioning/lifecyclePresentation.test.mjs`
- `tests/provisioning/refinement.test.mjs`

Nenhuma dependência nova, modificação de preload ou ampliação das permissões IPC foi introduzida nesse patch. A interface ainda não recebe automaticamente os erros detalhados do terminal RouterOS.

## 4. Homologação visual em 10/12/2026

Os prints do operador demonstram:

| Reserva | Apresentação confirmada |
|---|---|
| 4 / LAB-FINAL / 10.10.0.4 | Ativado, seis etapas verdes, cadastro 3 e matrícula SSH registrada |
| 3 / LAB-FINAL / 10.10.0.4 | Reserva encerrada, sem ação de purga de histórico cadastral |
| 2 / LAB-ELECTRON / 10.10.0.5 | Arquivado, IP em quarentena, ações de histórico e limpeza |
| 1 / LAB-MIKROTIK / 10.10.0.4 | Excluído permanentemente, indicação de IP liberado |

A busca `final` retornou duas das quatro reservas; uma busca inexistente mostrou mensagem de ausência de resultados; o filtro Ativas retornou somente a reserva 4. O operador aprovou a aparência e o funcionamento. Os prints não são uma medição de desempenho nem um teste de todos os casos concorrentes. Não foi necessário desprovisionar novamente a reserva 4 para a revisão visual.

O teste físico anterior comprovou geração/exportação do script, importação no hEX lite RouterOS 7.22.2, reutilização segura de IP, ativação, matrícula SSH e renovação TLS pelos serviços da VPS. A renovação e a purga de chaves são executadas no backend; não dependem do Electron aberto.

## 5. Ambiente e execução

Trabalhar na branch `feature/device-onboarding`, base revisada `9af4844`. Em desenvolvimento, manter o túnel SSH local para a API lab e executar `MKM_API_ENV=lab npm run dev`. O banner de laboratório indica banco e sessão separados de produção. O perfil lab usa loopback 13001; não há fallback para produção. Não armazenar segredos nos arquivos de configuração versionados.

Executar `npm test` como regressão final e `git diff --check` antes de publicar. O teste visual do operador já foi concluído, mas a saída integral do npm test da versão final ainda não foi registrada nesta conversa. Não executar `npm run build` nesta etapa, conforme decisão do projeto de permanecer em desenvolvimento até o MVP.

## 6. Próximas etapas e limites

Versionar os ajustes finais e revisar a branch contra `main`. O merge não habilita automaticamente as funcionalidades lab em produção. A promoção da API requer plano próprio, separado da publicação do código. O gateway administrativo WinBox/SSH será desenvolvido na etapa seguinte; não liberar conexões diretas que contornem as restrições existentes. Pesquisa global de reservas e telemetria de erros do RouterOS são possíveis incrementos posteriores.
