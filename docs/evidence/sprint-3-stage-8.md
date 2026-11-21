# Evidence — Sprint 3, Stage 8

## Objective

Correct the P02 same-element race so independent properties (task name and shape position) survive concurrent edits, while preserving deterministic resolution for concurrent writes to the same property. Validate migration from persisted snapshots using the previous plain-object format, run the automated test battery, and verify snapshot recovery after a backend restart.

## Implementation

- Commit: `966bf8c fix: merge concurrent BPMN field updates`.
- BPMN element properties are represented as separate Yjs map fields. Shape bounds remain one atomic field so concurrent coordinate changes do not get combined into an unintended geometry.
- Existing plain-object element values are migrated when the shared state is initialized.
- A focused unit test covers independent concurrent fields, a same-field concurrent write, and legacy snapshot migration.
- The repeated Playwright case checks concurrent rename plus move on the same task in ten isolated documents. A separate case checks an acknowledged rename followed by a move in ten documents.

## Automated commands and results

All commands ran in Docker Compose containers on the local Windows/WSL2 development host.

| Command/check | Result |
| --- | --- |
| `docker compose --profile test run --build --rm e2e npm run test --workspace @tcc/web` | Passed: 3 tests, 0 failures. Covers concurrent independent fields, deterministic same-field updates, and migration of legacy snapshot data. |
| `docker compose --profile test run --rm e2e npm run typecheck --workspace @tcc/web` | Passed. |
| `docker compose --profile test run --rm e2e npm run typecheck --workspace @tcc/server` | Passed. |
| `docker compose --profile test run --rm e2e npm run test --workspace @tcc/server` | Passed: 6 tests, 0 failures. |
| `docker compose --profile test run --rm e2e npm run e2e --workspace @tcc/web -- --workers=1` | Passed: 17 tests, 0 unexpected failures. The palette-creation diagnosis remains an expected-failure test and recorded 0/10 creations. |
| `docker compose --profile test run --rm -e PERSISTENCE_PROBE_MODE=write e2e npm run e2e --workspace @tcc/web -- --config=playwright.persistence.config.ts` | Passed: wrote the probe change and allowed the snapshot debounce. |
| `docker compose restart server` | Backend restart completed. |
| `docker compose --profile test run --rm -e PERSISTENCE_PROBE_MODE=verify e2e npm run e2e --workspace @tcc/web -- --config=playwright.persistence.config.ts` | Passed: 1 test; the changed task name was recovered after restart. |

The Playwright run also measured local edit-to-remote-render latency: 30 samples, median **9.25 ms**, P95 **13.1 ms**. This is a single local run and should not be treated as a performance guarantee.

## P02 and P03 outcomes

- **Concurrent independent edits on one BPMN task:** name and position both survived, and both clients converged in 10/10 isolated documents. Before this correction, one of the two edits was lost in each of the 10 attempts.
- **Sequential edits on one task:** an acknowledged rename survived a later move in 10/10 isolated documents.
- **Concurrent same-field updates:** replicas produced the same value in the focused unit test. This is deterministic conflict resolution, not semantic merging of two competing names or two competing positions.
- **Different-shape concurrent movement:** matching structured state in 10/10 isolated documents.
- **P03 delete versus live connection creation:** clients converged, no flow referenced a missing node, and structured BPMN XML round-trip passed in 10/10 isolated documents. The resulting diagram retained a Start-to-End connection after the intermediate task was deleted; this is connected, not orphaned, and remains a BPMN conflict-policy decision to review.
- **Palette creation:** Playwright's interaction created a task in 0/10 attempts. The test is marked as an expected failure so the rest of the suite can run. This does not establish whether a user's manual palette gesture is broken; palette interaction and its synchronization remain unvalidated.
- **Persistence:** a newly written document snapshot was restored after restarting the backend. This validates the tested snapshot path, not changes lost before the snapshot debounce or abrupt process failure.

## Interpretation and limits

The specific lost-update case is corrected for independent fields in the tested same-element race. Yjs convergence remains distinct from BPMN semantic integrity. Bounds and other compound properties remain atomic fields; two concurrent edits to the same field resolve deterministically according to Yjs map semantics, and one competing value may win. Evidence is limited to two local browser contexts, the test model and gestures, ten repetitions per repeated case, and one local latency run. The suite does not establish general BPMN 2.0 conformance, scalability, or production readiness.
