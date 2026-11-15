# Evidence — Sprint 3, Stage 3

## Objective

Validate Yjs synchronization of basic BPMN shape and sequence-flow operations between browser clients, including activity deletion precedence, structural cleanup, and BPMN XML round-tripping.

## Implementation

- Share BPMN shapes and sequence flows in a Yjs map keyed by BPMN element ID, keeping the CRDT state separate from BPMN XML.
- Apply remote additions, movement, deletion, names, and sequence-flow routes through bpmn-js modeling commands.
- Share external label positions with their BPMN elements and move event labels together with the parent shape. Preserve independently adjusted label positions and apply remote label updates in the other client.
- On the backend, remove sequence flows whose source or target shape is missing from the shared graph.
- Cover the concurrent deletion/connection-creation case by merging Yjs updates and verifying orphan cleanup and convergence.
- When bpmn-js deletes an activity, verify the resulting surviving connection remains structurally valid; its modeling behavior reconnects the start event to the end event.
- At stage 3, Hocuspocus documents remained in memory; JWT access control and MongoDB snapshots were implemented and documented in stages 4 and 5.

## Commands run and results

| Command/check | Result |
| --- | --- |
| `docker compose --profile test run --build --rm e2e npm run test --workspace @tcc/server` | Passed: 2 graph integrity tests, including merged concurrent updates, orphan-flow cleanup, and replica convergence. |
| `docker compose --profile test run --build --rm e2e` | Passed: 9 Playwright tests, including two-client name/document isolation, shape and external event-label movement, imported shape propagation, immediate rendering of a newly edited shape name in the second client, deletion, and XML round-trip. |
| `docker compose --profile test run --rm e2e sh -lc "npm run typecheck --workspace @tcc/web && npm run typecheck --workspace @tcc/server && npm run test --workspace @tcc/server"` | Passed: frontend and backend typechecks; all 5 backend tests. |

## Evidence limits

- Supported synchronization currently covers basic shapes, external label positions, and sequence flows; advanced BPMN constructs, lanes, boundary events, and arbitrary extension elements are outside this stage.
- Concurrent deletion and connection creation are covered at the Yjs merge and backend integrity level. Browser E2E covers sequential actions across two clients; full simultaneous pointer-operation races require further validation.
- Browser E2E adds a shape through BPMN XML import. Direct palette-based creation and advanced element-specific modeling commands need additional UI coverage.
- The first full E2E rerun had one delayed-import test failure; assigning that test a unique collaboration document isolated its state, and the full rerun passed all 6 tests.
- At the end of stage 3, the shared Yjs document was held in Hocuspocus memory; stage 5 adds MongoDB BSON snapshots and backend restart recovery.
- Document names select separate rooms but are not authorization boundaries by themselves; server-side authorization is enforced by the identity/access stage documented in `sprint-3-stage-4.md`.
- TLS, production proxying, and deployment security are not evaluated.
