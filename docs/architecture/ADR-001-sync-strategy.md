# ADR-001 — Estratégia de sincronização colaborativa

## Sprint 2 · Tarefa 3 · Direção experimental aprovada; validação técnica pendente

# Contexto

O editor BPMN exige múltiplos participantes, propagação de alterações e tratamento de concorrência (RF02–RF04, RNF02). A Sprint 1 comparou CRDT/Yjs e OT/ShareDB nos seis atributos ponderados; consistência, integridade BPMN e soberania são critérios não compensáveis.

# Alternativas e trade-offs

CRDT/Yjs: atualizações de tipos compartilhados convergem quando todas são recebidas; permite separar mecanismo de replicação e transporte, mas não assegura invariantes do grafo BPMN. OT/ShareDB: servidor coordena operações sobre documentos JSON, com tipos de transformação; facilita uma política de coordenação, mas exige modelagem das operações e sua integração com BPMN. Não há benchmark comparável produzido pelo TCC. \[1\] \[2\]

# Encaminhamento proposto

Decisão aprovada para a PoC: implementar CRDT/Yjs como estratégia experimental de sincronização, mantendo OT/ShareDB como alternativa de contingência. A aprovação autoriza a implementação limitada, não a adoção definitiva. A elegibilidade de Yjs depende de testes de convergência, integridade BPMN/XML, latência e integração (AQ01–AQ04).

# Consequências e pendências

Benefício esperado: testar convergência Yjs em implantação self-hosted. Integrações planejadas: regra de exclusão prevalecente no adaptador BPMN (ADR-002), JWT individual com autorização por documento e snapshots binários MongoDB (ADR-003). Permanecem sem validação a correção da reconciliação, a integridade BPMN, a latência e a durabilidade. Não há resultados experimentais nesta Sprint.

# Referências

\[1\] Yjs. Document updates. [https\://docs.yjs.dev/api/document-updates](https://docs.yjs.dev/api/document-updates)  
\[2\] ShareDB. Documentation. [https\://github.com/share/sharedb/blob/main/docs/index.md](https://github.com/share/sharedb/blob/main/docs/index.md)  
\[3\] Sprint 1 — Comparação Yjs × ShareDB. [https\://docs.google.com/document/d/1dbuRNGKp7T6ya-UKVCI9ZEZjc81jKQj0qfNvHx-gFuc/edit](https://docs.google.com/document/d/1dbuRNGKp7T6ya-UKVCI9ZEZjc81jKQj0qfNvHx-gFuc/edit)  
