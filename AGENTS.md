
# TCC — Editor BPMN 2.0 Colaborativo

## Objetivo
Desenvolver uma prova de conceito (PoC) limitada para validar a arquitetura de um editor BPMN 2.0 colaborativo em tempo real e self-hosted.

O objetivo acadêmico é avaliar decisões arquiteturais, não entregar um produto completo.

## Decisões aprovadas para a PoC

1. Sincronização: Yjs (CRDT).
   - ShareDB/OT permanece alternativa.
   - Convergência de dados não implica integridade BPMN.

2. Conflitos BPMN:
   - Exclusão de atividade prevalece sobre a criação concorrente de conexões relacionadas.
   - Conexões órfãs devem ser removidas ou descartadas.
   - Validar o estado final e o round-trip BPMN XML.

3. Persistência:
   - MongoDB self-hosted.
   - Snapshots consolidados do estado Yjs em BSON Binary.
   - Testar recuperação após reinício.
   - Documentar a possível perda de alterações entre snapshots.

4. Autenticação e autorização:
   - JWT individual.
   - Autorização por documento, validada no servidor.
   - Dois usuários de teste.
   - Testar acesso permitido, negado e token expirado.

## Ambiente
- Desenvolvimento no Windows.
- Docker Desktop com WSL 2.
- Node.js e npm executados em contêineres, não instalados obrigatoriamente no Windows.
- Frontend e backend preferencialmente em TypeScript.
- Docker Compose para executar os serviços.
- bpmn-js como candidato para o editor visual.

## Escopo experimental
Validar edição BPMN básica, sincronização entre dois clientes, concorrência, integridade estrutural, importação/exportação XML, persistência, recuperação e controle mínimo de acesso.

Não implementar funcionalidades de produto que não contribuam diretamente para esses testes.

## Regras de trabalho
- Implementar uma etapa por vez.
- Antes de codificar, apresentar plano, arquivos afetados e critérios de aceite.
- Preferir soluções simples e modulares.
- Usar versões fixadas de dependências e imagens.
- Não declarar testes aprovados sem executá-los.
- Registrar comandos de teste, resultados, falhas e limitações.
- Não fazer commits ou alterações arquiteturais significativas sem aprovação.
- Manter README e documentação de evidências atualizados.

## Referências do projeto
Relatório:
https://docs.google.com/document/d/1mlYF6PDOXkVkP5Hjv_KOmFuaYEBsMGOsrYGKemMDPZM/edit

Artefatos da Sprint 2:
https://drive.google.com/drive/folders/1F_4S2WZzJZOmTmu_RTYc3wHxRrnXakq_

As decisões foram aprovadas para implementação experimental.
A validação técnica e a adoção definitiva permanecem pendentes.

## Arquitetura de software

Adotar Clean Architecture e DDD de forma pragmática.

Organização:
- Monorepositório TypeScript.
- Frontend e backend em apps separados.
- Backend inicialmente como monólito modular.
- Separação por módulos de negócio:
  - Documents
  - Collaboration
  - Identity & Access

Estrutura interna dos módulos de backend:
- domain: entidades, value objects e regras de negócio.
- application: casos de uso e portas.
- infrastructure: implementações técnicas e adaptadores.
- presentation: interfaces HTTP/WebSocket.

Regras:
1. Domain não depende de infraestrutura, frameworks ou banco.
2. Application depende de abstrações internas, não de MongoDB.
3. Infrastructure implementa as portas da aplicação.
4. Presentation recebe entradas e chama casos de uso.
5. Não importar código de infrastructure diretamente no domain.
6. Não criar interfaces, entidades ou camadas sem responsabilidade real.
7. Não utilizar microsserviços nesta PoC.
8. Manter dependências entre módulos explícitas.
9. Separar o modelo BPMN do estado binário específico do Yjs.
10. Validar invariantes BPMN após operações concorrentes.

Implementar a estrutura progressivamente.
Não gerar diretórios vazios ou abstrações apenas para cumprir
um padrão arquitetural.
