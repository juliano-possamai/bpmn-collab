# ADR-003 — Implantação self-hosted e persistência

## Sprint 2 · Tarefa 3 · Direção experimental aprovada; segurança produtiva pendente

# Contexto

A solução deve operar em ambiente privado sem SaaS obrigatório (RNF01), armazenar e recuperar estado (RF06), separar responsabilidades (RNF05) e definir fronteiras de segurança (RNF04, RF11). AQ05 e AQ06 avaliam recuperação e soberania de dados; AQ06 é eliminatório.

# Alternativas e trade-offs

A: serviço gerenciado obrigatório — simplifica a operação, mas contraria a soberania dos dados. B: contêineres próprios e persistência desacoplada em MongoDB self-hosted — facilita metadados e evolução, com mais operação. C: arquivos em volume persistente — menor complexidade, porém flexibilidade limitada. D: estado somente em memória — não atende RF06. A opção B foi aprovada para a PoC, não para produção.

# Encaminhamento proposto

Decisões aprovadas para a PoC: MongoDB self-hosted com snapshots consolidados do estado Yjs em BSON Binary por diagrama, testando recuperação após reinício. Autenticação individual por JWT e autorização por documento antes do acesso à sessão e ao estado compartilhado, com dois usuários de teste. O servidor verificará assinatura, expiração e alegações aplicáveis (emissor e público-alvo), além das permissões. Emissor de tokens, esquema de autorização e periodicidade dos snapshots serão detalhados na implementação.

# Consequências e pendências

Benefícios esperados: soberania (AQ06), persistência separada, autenticação reutilizável e recuperação mínima (RF06/AQ05). Evidências pendentes: acesso permitido e negado por diagrama, rejeição de JWT inválido ou expirado, snapshots BSON Binary e recuperação após reinício. Snapshots podem perder alterações após a última gravação; registrar frequência e limites de durabilidade. Não se presume segurança produtiva, alta disponibilidade, SSO, backup operacional ou conformidade regulatória.

# Referências

\[1\] C4 Model. Container diagram. [https\://c4model.com/diagrams/container](https://c4model.com/diagrams/container)  
\[2\] Sprint 1 — Matriz RF/RNF. [https\://docs.google.com/spreadsheets/d/1evemIEQaDTRh-w21ckdnuqWFShXz-hZdg9utu9s1ak4/edit](https://docs.google.com/spreadsheets/d/1evemIEQaDTRh-w21ckdnuqWFShXz-hZdg9utu9s1ak4/edit)  
\[3\] Sprint 1 — Síntese dos ADRs candidatos. [https\://docs.google.com/document/d/1x1EcS2pKoC-I0exVZ6\_n03bgB2kfovVXwxgmyxpJGk0/edit](https://docs.google.com/document/d/1x1EcS2pKoC-I0exVZ6_n03bgB2kfovVXwxgmyxpJGk0/edit)