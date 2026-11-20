# Sprint 3 — Experimental Summary

## Scenario results

| Scenario | Result | Evidence and scope |
| --- | --- | --- |
| P01 Session | Meets the executed criteria | Two browser clients synchronize task names, shape changes, and document isolation. See [stage 3](sprint-3-stage-3.md) and [stage 4](sprint-3-stage-4.md). |
| P02 Concurrency | Partially meets the tested criteria | Different-shape moves converged in 10/10 repetitions. Same-element edits converged but lost one of the two independent changes in every attempt. Palette-based task creation was not achieved by the Playwright interaction (0/10). See [stage 7](sprint-3-stage-7.md). |
| P03 Integrity | Meets the tested no-orphan and round-trip criteria, with a behavior to review | Concurrent connection creation versus task deletion converged without orphan references in 10/10 repetitions, and exported XML survived reimport. The resulting XML retained a Start-to-End connection after deleting the intermediate task; review this outcome against the intended conflict policy. See [stages 3](sprint-3-stage-3.md), [6](sprint-3-stage-6.md), and [7](sprint-3-stage-7.md). |
| P04 BPMN XML | Meets the executed sample criteria | The starter model and a synchronized deletion were exported and reimported with selected IDs and references checked. General BPMN 2.0 conformance is not established. See [stages 2](sprint-3-stage-2.md) and [3](sprint-3-stage-3.md). |
| P05 Persistence | Meets the restart-recovery criteria for the executed probe | A changed task name was restored from a BSON Binary Yjs snapshot after restarting the backend. Debounce-related loss before snapshot and abrupt-failure recovery remain limitations. See [stage 5](sprint-3-stage-5.md). |
| P06 Latency/self-hosted | Partially determined | A local Docker Compose run recorded 30 edit-to-remote-render samples: median **12.55 ms**, P95 **38.4 ms**. This is an observation from one run, not a repeatable performance characterization. See [stage 6](sprint-3-stage-6.md). |
| P07 Access JWT | Meets the executed authorization criteria | Backend checks cover valid, invalid, and expired tokens plus document allow/deny; browser E2E verifies that a denied client receives no private document content. Expiration of an already authenticated WebSocket session was not evaluated. See [stage 4](sprint-3-stage-4.md). |

“Meets” refers only to the explicit scenario and sample described in the linked evidence. It does not imply production readiness or prove behavior outside the tested scope.

## Overall interpretation

The PoC demonstrates the selected self-hosted path for basic two-client editing with Yjs, JWT document checks, MongoDB BSON Binary snapshots, and recovery after a backend restart. Repeated tests show convergence for concurrent moves and for the P03 deletion/connection race, but the same-element case loses one independent update, palette creation was not validated through Playwright, and the resulting P03 connection rewrite needs architectural review. P06 remains only partially determined because its latency values come from one small local run. The experiment does not establish scalability, formal BPMN 2.0 conformance, abrupt-failure durability, or production security.

## Follow-up evidence that would strengthen the evaluation

- Investigate preserving independent field edits on one BPMN element and verify palette-based creation with a reliable browser interaction.
- Decide whether the observed Start-to-End connection after task deletion matches the P03 conflict policy; expand the rule and regression tests accordingly.
- Repeat P06 with documented sample sizes and controlled host/load conditions; compare only runs measured with the same method.
- Test expiry of an already established WebSocket session if that behavior is relevant to the report's access-control claims.
- Expand BPMN XML coverage beyond the starter model before making broader interoperability claims.
