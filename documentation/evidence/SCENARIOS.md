# Demonstration evidence

All sessions linked below were executed locally with NVIDIA Nemotron Lightning. Each JSON trace records the original sequence, messages, quality reports, and terminal result. The PDF exports are alongside the traces.

| Scenario | Evidence | Observed behavior |
|---|---|---|
| A | [Successful upload and optimization](25c539e3-0f47-45a0-9f2a-6ae8b24058ba.json) | WebP output measured 21,144 bytes, with SSIM 0.9640 and 94.8% reduction. |
| B | [Measured improvement](a12f76e2-939d-4565-90f0-133ce9c6b12d.json) | JPEG quality changed from 85 to 90. SSIM improved from 0.9631 to 0.9719 and all constraints passed. |
| C | [Short-term memory](0f9b25bb-eb25-4cdf-bd56-d885ff02c993.json) | The Tree of Thought search avoided re-executing known strategy fingerprints, then selected a measured candidate. |
| D | [Source](65d354f2-4b1d-4eb1-83ad-3c43d5be0638.json) · [Memory off](ed69b945-20dc-4d59-a230-1c5f14dd1877.json) · [Memory on](affb8ac3-1030-49de-80d3-57b00ee7acd9.json) | A retrieved lossless PNG experience replaced the model's initial WebP strategy on the same held-constant target and quality floor. The memory-enabled run passed in one attempt, while the control passed in two. |
| E | [Self-consistency](d29b6817-bef1-426d-aea1-9900042d9bb9.json) | Separate NVIDIA requests were grouped and a chosen candidate was measured. |
| F | [Tree of Thought](0f9b25bb-eb25-4cdf-bd56-d885ff02c993.json) | Two measured branches, pruning and justified final selection. |
| G | [Repeated ReAct](b26e21ac-8747-44de-820f-9a4158d60abd.json) | Two Reason–Act–Observe cycles retained measured feedback and ended with the objective unmet. |
| H | [Reflection and revised action](a12f76e2-939d-4565-90f0-133ce9c6b12d.json) | Independent criticism preceded the changed encoding parameters and the new quality report. |
| I | [Infeasible one-byte target](3f74ed47-1a1e-462d-bcf8-1981c8947b32.json) | A measured output was retained with the target-size failure and an unmet-objective status. |
| J | [Benchmark ledger](comparison.json) · [CSV summary](comparison.csv) | 105 recorded outcomes across seven methods and five test cases, including execution failures. |

For paired prompting evidence, see the [zero-shot CoT](eff4e786-1429-4f60-a0f1-3747b8345056.json) and [few-shot CoT](a403759f-6dd0-4391-917b-78b4f2f72f36.json) traces. The benchmark comparison is the controlled basis for comparing their outcomes. The memory comparison demonstrates a concrete decision change in the recorded runs and does not establish a general advantage from memory.
