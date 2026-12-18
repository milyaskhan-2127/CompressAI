# Assignment traceability

See the [assignment PDF](../Assignment_3_Agent_Based_Modeling.pdf) for the official requirements and the [approved plan](IMPLEMENTATION_PLAN.md) for the complete acceptance matrix. The application sets evidence status from executed NVIDIA sessions and recorded evaluations.

| Requirement | Runtime evidence | Where to inspect |
|---|---|---|
| ABM-01 Communication | Matched direct messages and explicit shared-state reads/revisions | Observatory, Conversation and State |
| ABM-02 Observation | Decoder properties and candidate measurements | Observatory, Tools and iteration timeline |
| ABM-03 Adaptation | Old strategy, measured trigger, new strategy and new outcome | Observatory, execution log |
| ABM-04 Loops | Multiple iterations, budget and terminal reason | Observatory timeline |
| ABM-05 Input–Output | One direct proposal and measured candidate | Reasoning Lab |
| ABM-06 CoT | Short, named decision summaries and executed strategy | Reasoning Lab |
| ABM-07 Few-Shot | Three measured example artifacts and zero-shot comparison | Reasoning Lab, Evaluation Laboratory |
| ABM-08 Self-Consistency | Independent request IDs, proposal groups, aggregation, measured tie resolution | Reasoning Lab |
| ABM-09 Tree of Thought | Parent-linked branches, measured candidates, pruning and selected output | Reasoning Lab |
| ABM-10 ReAct | Repeated decision, action, measurement and revised action | Reasoning Lab and Observatory |
| ABM-11 Memory | Failed strategy checked by a later decision and an applied cross-session lesson | Memory Explorer |
| ABM-12 Reflection | Independent critique and measured improvement | Observatory |
| ABM-13 Comparison | All seven methods on five common cases and illustrated cost trade-offs | Evaluation Laboratory |

Academic minimum is three interacting agents. CompressAI provides five. The architecture, evidence logs, comparison results, report, and live walkthrough together form the remaining submission package.
