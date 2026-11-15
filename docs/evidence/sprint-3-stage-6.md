# Evidence — Sprint 3, Stage 6

## Objective

Extend validation to simultaneous browser operations (P02), the deletion-versus-connection case through two browser sessions and XML round-trip (P03), and a first local self-hosted latency sample (P06).

## Method

- P02: Alice and Bob opened the same isolated Yjs document and dragged different BPMN shapes at the same time. The test checked that both clients settled on matching coordinates for both shapes.
- P03: Alice deleted the review task while Bob imported a diagram containing a competing connection to that task. Both operations were started concurrently. The test checked that both clients converged without the deleted task or competing flow, then exported and reimported BPMN XML and checked the result again.
- P06: in the local Docker Compose deployment, one browser renamed the same task 30 times in sequence. Each sample measured from pressing Enter to the renamed task appearing in the other browser's DOM. The nearest-rank P95 and conventional median were calculated from the samples.

## Commands run and results

| Command/check | Result |
| --- | --- |
| `docker compose --profile test run --build --rm e2e npm run e2e --workspace @tcc/web -- --grep "P02|P03|P06"` | Passed: all 3 new scenarios. Initial run measured median 10.2 ms and P95 11.8 ms; a full-suite run was used for the recorded sample below. |
| `docker compose --profile test run --build --rm e2e` | Passed: all 12 Playwright tests, including P02, P03, and P06. The P06 run recorded 30 samples, median **12.55 ms**, and P95 **38.4 ms**. |
| `docker compose --profile test run --rm e2e sh -lc "npm run typecheck --workspace @tcc/web && npm run typecheck --workspace @tcc/server && npm run test --workspace @tcc/server"` | Passed: both typechecks and all 6 backend tests. |

## Evidence limits

- P02 covers simultaneous moves of two different shapes. It does not test competing edits to the same property or large diagrams.
- P03 starts deletion and XML import concurrently in two clients. The competing connection is introduced by importing a diagram; palette-driven connection creation and broader BPMN element types are not covered.
- P06 is one 30-sample run on the local Docker Compose setup. It includes browser rendering, application handling, and local network/container scheduling; it isolates no individual component and has no network shaping or remote-host comparison. The result describes this run only and is not a performance guarantee.
- The experiment validates selected scenarios for this PoC. It does not establish general BPMN 2.0 conformance, production readiness, scalability, or durable-write guarantees between snapshots.
