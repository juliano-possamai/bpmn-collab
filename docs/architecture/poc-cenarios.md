# Escopo e Cenários de Validação da PoC

## Sprint 2 · Tarefa 4 · Plano experimental — execução reservada à Sprint 3

# 1\. Pergunta crítica e hipótese

É possível sincronizar alterações BPMN 2.0 entre dois clientes com Yjs, mantendo convergência, integridade, autenticação individual e recuperação em implantação self-hosted? Yjs está aprovado como base experimental, não como tecnologia validada definitivamente. ShareDB permanece alternativa diante de limitações (ADR-001).

# 2\. Escopo mínimo e limites

Incluído (RF01–RF06): edição BPMN com dois clientes, sincronização Yjs, concorrência, importação/exportação XML e recuperação após reinício. Aplicar exclusão prevalecente com remoção/descarte de conexões órfãs. Persistir snapshots binários Yjs em BSON Binary no MongoDB self-hosted. Adicionar JWT individual, autorização por documento e dois usuários de teste (validação mínima de RF11). bpmn-js permanece candidato para a interface; provedor de sincronização, esquema compartilhado, emissão de tokens e frequência de snapshots serão detalhados na implementação.  
Fora do escopo: produto pronto para produção, gestão corporativa de identidades, SSO, permissões complexas, presença/cursores, histórico completo de versões, comentários, alta disponibilidade, benchmark de escala, SLA e certificação de conformidade. RF11 recebe validação parcial na PoC (autorização por documento); demais RF07–RF12 e RNF07–RNF12 serão tratados documentalmente quando pertinente.

# 3\. Matriz de cenários e evidências esperadas

| Cenário | Estímulo / condição | Evidência / critério esperado | RF / AQ |
| :---- | :---- | :---- | :---- |
| P01 Sessão | Abrir 2 clientes no mesmo diagrama e editar atividade | Ambos veem mesmo elemento e atualizações; logs da sessão | RF01–RF03 / AQ01 |
| P02 Concorrência | Criar/mover elementos simultaneamente nos 2 clientes | Comparar estados após estabilizar; registrar conflitos | RF04 / AQ01 |
| P03 Integridade | Excluir atividade enquanto outro cliente cria conexão para ela | Exclusão prevalece; conexões órfãs removidas ou descartadas; ambos os clientes convergem; exportar e reimportar XML | RF04–RF05 / AQ02 |
| P04 BPMN XML | Importar, editar, exportar e reimportar modelo BPMN válido | Arquivo reimportável; IDs e vínculos importantes preservados | RF01, RF05 / AQ02 |
| P05 Persistência | Persistir snapshot Yjs BSON Binary em MongoDB self-hosted; reiniciar serviço e reabrir diagrama | Restaurar estado consolidado do MongoDB; registrar passos, logs, periodicidade e risco entre snapshots | RF06 / AQ05 |
| P06 Latência/self-hosted | Repetir operações em infraestrutura privada controlada | Mediana/P95 e amostra; demonstrar ausência de SaaS obrigatório | RNF01, RNF03 / AQ03, AQ06 |
| P07 Acesso JWT | Dois usuários; JWT válido/inválido/expirado; acessar diagramas com permissões diferentes | Acesso permitido e negado pelo servidor por documento; impedir leitura e atualizações não autorizadas; registrar logs | RF11, RNF04 / AQ06 |

# 4\. Protocolo de observação e avaliação

Em cada cenário, registrar versão das bibliotecas, modelo BPMN de entrada, operações e ordem de execução, evidência visual ou logs, estado inicial/final e resultado: Atende, Não atende ou ND (não determinado). Para AQ01, comparar os estados estruturados após a estabilização; para AQ02, inspecionar referências e executar round-trip de importação/exportação; para AQ03, medir latência ponta a ponta com tamanho de amostra, mediana e P95 informados. Não estipular meta numérica sem fundamentação e não fabricar métricas.  
Condições eliminatórias para indicar elegibilidade: AQ01 exige convergência e estratégia para conflitos observados; AQ02 exige preservação estrutural e interoperabilidade nos cenários executados; AQ06 exige operação sem armazenamento de dados essencial em SaaS obrigatório. Resultado inconclusivo não equivale a aprovação. Eventuais exceções devem ser registradas como riscos residuais.

# 5\. Riscos, bloqueios e revisão humana

Decisões aprovadas para a PoC: Yjs; exclusão prevalece sobre conexões concorrentes órfãs; snapshots BSON Binary em MongoDB self-hosted; JWT individual e autorização por documento com dois usuários. A execução Sprint 3 registrou evidências para P01–P07, com P06 parcialmente determinado e limites específicos de amostra nos demais cenários; consulte a [síntese experimental](../evidence/sprint-3-summary.md) e os relatórios por etapa em `docs/evidence/`. Essas verificações não equivalem a uma validação geral da arquitetura: os ADRs continuam refletindo direção experimental aprovada, não arquitetura validada. A durabilidade entre snapshots, recuperação após falha abrupta, segurança de produção e cenários BPMN mais amplos permanecem fora do que foi demonstrado.

# 6\. Referências e rastreabilidade

Matriz RF/RNF: [https\://docs.google.com/spreadsheets/d/1evemIEQaDTRh-w21ckdnuqWFShXz-hZdg9utu9s1ak4/edit](https://docs.google.com/spreadsheets/d/1evemIEQaDTRh-w21ckdnuqWFShXz-hZdg9utu9s1ak4/edit)  
Matriz de Atributos: [https\://docs.google.com/spreadsheets/d/1Z42B8Q0o9XUlW-pPlnamcOxEXphqdDPk-BL0428S5B4/edit](https://docs.google.com/spreadsheets/d/1Z42B8Q0o9XUlW-pPlnamcOxEXphqdDPk-BL0428S5B4/edit)  
Documentação C4 / ADRs: pasta Sprint 2; Yjs Document Updates: [https\://docs.yjs.dev/api/document-updates](https://docs.yjs.dev/api/document-updates)  
bpmn-js walkthrough: [https\://bpmn.io/toolkit/bpmn-js/walkthrough/](https://bpmn.io/toolkit/bpmn-js/walkthrough/)  
