# Sprint 3 — Experimental Summary

## Scenario results

| Scenario | Result | Evidence and scope |
| --- | --- | --- |
| P01 Session | Meets the executed criteria | Two browser clients synchronize task names, shape changes, and document isolation. See [stage 3](sprint-3-stage-3.md) and [stage 4](sprint-3-stage-4.md). |
| P02 Concurrency | Meets the executed criteria, within the tested case | Two clients moved different BPMN shapes simultaneously and converged on matching positions. Same-property conflicts and large diagrams were not evaluated. See [stage 6](sprint-3-stage-6.md). |
| P03 Integrity | Meets the executed criteria, within the tested case | Concurrent task deletion and connection creation converged without an orphan; exported XML was reimported. Backend merged-update checks also cover orphan cleanup. See [stages 3](sprint-3-stage-3.md) and [6](sprint-3-stage-6.md). |
| P04 BPMN XML | Meets the executed sample criteria | The starter model and a synchronized deletion were exported and reimported with selected IDs and references checked. General BPMN 2.0 conformance is not established. See [stages 2](sprint-3-stage-2.md) and [3](sprint-3-stage-3.md). |
| P05 Persistence | Meets the restart-recovery criteria for the executed probe | A changed task name was restored from a BSON Binary Yjs snapshot after restarting the backend. Debounce-related loss before snapshot and abrupt-failure recovery remain limitations. See [stage 5](sprint-3-stage-5.md). |
| P06 Latency/self-hosted | Partially determined | A local Docker Compose run recorded 30 edit-to-remote-render samples: median **12.55 ms**, P95 **38.4 ms**. This is an observation from one run, not a repeatable performance characterization. See [stage 6](sprint-3-stage-6.md). |
| P07 Access JWT | Meets the executed authorization criteria | Backend checks cover valid, invalid, and expired tokens plus document allow/deny; browser E2E verifies that a denied client receives no private document content. Expiration of an already authenticated WebSocket session was not evaluated. See [stage 4](sprint-3-stage-4.md). |

“Meets” refers only to the explicit scenario and sample described in the linked evidence. It does not imply production readiness or prove behavior outside the tested scope.

## Overall interpretation

The PoC demonstrates the selected self-hosted path for basic two-client editing with Yjs, JWT document checks, MongoDB BSON Binary snapshots, and recovery after a backend restart. The tested conflict case preserves the chosen deletion and orphan-flow rule, and the tested BPMN XML samples survive round-trip checks. P06 remains only partially determined because its latency values come from one small local run. The experiment does not establish scalability, formal BPMN 2.0 conformance, abrupt-failure durability, or production security.

## Follow-up evidence that would strengthen the evaluation

- Repeat P02 and P03 over multiple runs, including same-property edits and direct palette-based connection creation.
- Repeat P06 with documented sample sizes and controlled host/load conditions; compare only runs measured with the same method.
- Test expiry of an already established WebSocket session if that behavior is relevant to the report's access-control claims.
- Expand BPMN XML coverage beyond the starter model before making broader interoperability claims.
