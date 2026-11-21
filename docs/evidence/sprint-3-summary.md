# Sprint 3 — Experimental Summary

## Scenario results

| Scenario | Result | Evidence and scope |
| --- | --- | --- |
| P01 Session | Meets the executed criteria | Two browser clients synchronize task names, shape changes, and document isolation. See [stage 3](sprint-3-stage-3.md) and [stage 4](sprint-3-stage-4.md). |
| P02 Concurrency | Meets the tested criteria for independent fields; remains partial for palette interaction and same-field conflict semantics | After the field-level update correction, concurrent rename and movement on one task both survived and converged in 10/10 repetitions; acknowledged rename followed by movement also passed 10/10. Different-shape moves converged 10/10. Concurrent writes to the same field remain deterministic last-writer behavior, not semantic merge. Playwright palette creation remained 0/10. See [stages 7](sprint-3-stage-7.md) and [8](sprint-3-stage-8.md). |
| P03 Integrity | Meets the tested no-orphan and round-trip criteria, with a behavior to review | Concurrent connection creation versus task deletion converged without orphan references in 10/10 repetitions, and exported XML survived reimport. The resulting XML retained a Start-to-End connection after deleting the intermediate task; review this outcome against the intended conflict policy. See [stages 3](sprint-3-stage-3.md), [6](sprint-3-stage-6.md), and [7](sprint-3-stage-7.md). |
| P04 BPMN XML | Meets the executed sample criteria | The starter model and a synchronized deletion were exported and reimported with selected IDs and references checked. General BPMN 2.0 conformance is not established. See [stages 2](sprint-3-stage-2.md) and [3](sprint-3-stage-3.md). |
| P05 Persistence | Meets the restart-recovery criteria for the executed probe | A changed task name was restored from a BSON Binary Yjs snapshot after restarting the backend, including a new post-correction probe. Debounce-related loss before snapshot and abrupt-failure recovery remain limitations. See [stages 5](sprint-3-stage-5.md) and [8](sprint-3-stage-8.md). |
| P06 Latency/self-hosted | Partially determined | The latest local Docker Compose run recorded 30 edit-to-remote-render samples: median **9.25 ms**, P95 **13.1 ms**. Earlier stage 6 measured median **12.55 ms**, P95 **38.4 ms**. Each is one local run, not a controlled or repeatable performance characterization. See [stages 6](sprint-3-stage-6.md) and [8](sprint-3-stage-8.md). |
| P07 Access JWT | Meets the executed authorization criteria | Backend checks cover valid, invalid, and expired tokens plus document allow/deny; browser E2E verifies that a denied client receives no private document content. Expiration of an already authenticated WebSocket session was not evaluated. See [stage 4](sprint-3-stage-4.md). |

“Meets” refers only to the explicit scenario and sample described in the linked evidence. It does not imply production readiness or prove behavior outside the tested scope.

## Overall interpretation

The PoC demonstrates the selected self-hosted path for basic two-client editing with Yjs, JWT document checks, MongoDB BSON Binary snapshots, and recovery after a backend restart. The field-level correction preserved independent same-element edits in 10/10 repeated attempts; writes to the same field still resolve deterministically with one competing value winning. Concurrent movement and the P03 deletion/connection race converged in their tested repetitions. Palette creation remains unvalidated through Playwright, and the resulting P03 connection rewrite needs architectural review. P06 remains only partially determined because its latency values come from small local runs. The experiment does not establish scalability, formal BPMN 2.0 conformance, abrupt-failure durability, or production security.

## Follow-up evidence that would strengthen the evaluation

- Verify palette-based creation with a reliable browser interaction, and decide whether same-field conflicts need anything beyond deterministic winner selection.
- Decide whether the observed Start-to-End connection after task deletion matches the P03 conflict policy; expand the rule and regression tests accordingly.
- Repeat P06 with documented sample sizes and controlled host/load conditions; compare only runs measured with the same method.
- Test expiry of an already established WebSocket session if that behavior is relevant to the report's access-control claims.
- Expand BPMN XML coverage beyond the starter model before making broader interoperability claims.
