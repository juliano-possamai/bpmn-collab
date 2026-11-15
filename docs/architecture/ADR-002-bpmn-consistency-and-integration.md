# ADR-002 — Integração colaborativa e integridade BPMN

## Sprint 2 · Tarefa 3 · Política da PoC aprovada; validação técnica pendente

# Contexto

Edições simultâneas sobre nós e conexões podem resultar em diagramas cuja estrutura e referências são inválidas, mesmo quando o estado distribuído converge. O projeto exige importação/exportação BPMN XML (RF01, RF04, RF05; RNF02, RNF06). \[1\]

# Alternativas e trade-offs

A: sincronizar somente XML completo — integração inicial simples, porém alto risco de sobrescritas e conflitos grosseiros. B: sincronizar operações estruturadas e validar invariantes do domínio — maior esforço, porém granularidade e rastreabilidade de operações. C: sincronizar apenas estado visual sem modelo BPMN — insuficiente para interoperabilidade. A alternativa B é hipótese arquitetural, não comportamento já validado.

# Encaminhamento proposto

Decisão aprovada para a PoC: integrar editor e estado Yjs por adaptador de operações e referências BPMN, verificando invariantes após alterações remotas e realizando exportação/reimportação XML. Política de concorrência aprovada: exclusão de atividade prevalece sobre conexão concorrente que a referencie; conexões órfãs serão removidas ou descartadas na reconciliação. O algoritmo e sua eficácia ainda dependem de implementação e testes; convergência Yjs não comprova validade BPMN.

# Consequências e pendências

Benefícios esperados: modularidade (RNF05), regra de conflito verificável e adaptador evolutivo. Riscos: eco de eventos, remoção determinística de referências órfãs e integração com undo/redo. Validar com dois clientes: exclusão simultânea à criação de conexão, convergência, inexistência de referências a elementos excluídos e round-trip BPMN XML. Outras classes de conflito permanecem fora da garantia experimental.

# Referências

\[1\] bpmn.io. bpmn-js walkthrough. [https\://bpmn.io/toolkit/bpmn-js/walkthrough/](https://bpmn.io/toolkit/bpmn-js/walkthrough/)  
\[2\] OMG. BPMN 2.0.2. [https\://www\.omg.org/spec/BPMN/2.0.2/](https://www.omg.org/spec/BPMN/2.0.2/)  
\[3\] Sprint 1 — Matriz de atributos. [https\://docs.google.com/spreadsheets/d/1Z42B8Q0o9XUlW-pPlnamcOxEXphqdDPk-BL0428S5B4/edit](https://docs.google.com/spreadsheets/d/1Z42B8Q0o9XUlW-pPlnamcOxEXphqdDPk-BL0428S5B4/edit)

