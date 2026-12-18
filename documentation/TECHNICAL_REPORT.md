# CompressAI technical report

## System design

CompressAI is a standalone image optimization application using five agents, a direct message bus, revisioned shared state, SQLite persistence, and an event-driven React Flow Observatory. NVIDIA generates structured decision artifacts. Local Pillow, OpenCV, NumPy and scikit-image functions decode, encode, and measure each image. The Soft Ocean Glass workspace displays the same stored events used by live views and replay.

The [architecture](ARCHITECTURE.md), [evaluation protocol](EVALUATION.md), and [requirement traceability](TRACEABILITY.md) describe the implementation and acceptance paths.

## Comparative method and results

Benchmark `1e4f69cd-8b81-470a-a9c3-aff8f665cc6e` used `nvidia/nemotron-3.5-lightning-30b-a3b` with prompt version `image-decisions-v3`. It recorded 105 of 105 trial outcomes and has state **completed**. The ledger recorded 10 execution failures.

| Reasoning method | Runs | Correctness | Consistency | Mean runtime | Mean decision steps |
|---|---:|---:|---:|---:|---:|
| Input–Output | 15 | 73.3% | 86.7% | 1.72 s | 1.0 |
| Chain of Thought | 15 | 73.3% | 86.7% | 5.72 s | 4.7 |
| Few-Shot CoT | 15 | 73.3% | 86.7% | 5.11 s | 4.3 |
| CoT + Self-Consistency | 15 | 53.3% | 60.0% | 11.11 s | 12.4 |
| Tree of Thought | 15 | 80.0% | 73.3% | 18.49 s | 8.0 |
| ReAct | 15 | 80.0% | 100.0% | 7.84 s | 7.8 |
| ReAct + Reflection | 15 | 100.0% | 100.0% | 6.22 s | 6.2 |

| Reasoning method | Mean provider calls | Mean reported tokens | Mean tools | Mean attempts |
|---|---:|---:|---:|---:|
| Input–Output | 1.0 | 707 | 5.8 | 0.9 |
| Chain of Thought | 1.7 | 1859 | 6.1 | 0.8 |
| Few-Shot CoT | 1.1 | 3134 | 5.7 | 0.9 |
| CoT + Self-Consistency | 3.9 | 4376 | 8.3 | 0.8 |
| Tree of Thought | 3.5 | 5399 | 8.7 | 1.2 |
| ReAct | 2.6 | 3047 | 7.9 | 1.1 |
| ReAct + Reflection | 2.0 | 2378 | 7.4 | 1.2 |

## Interpretation

- Chain of Thought relative to Input–Output: +0.0 percentage points in observed correctness and +4.00 seconds mean runtime.
- Few-Shot CoT relative to Chain of Thought: +0.0 percentage points in observed correctness and -0.62 seconds mean runtime.
- CoT + Self-Consistency relative to Chain of Thought: -20.0 percentage points in observed correctness and +5.39 seconds mean runtime.
- Tree of Thought relative to Chain of Thought: +6.7 percentage points in observed correctness and +12.77 seconds mean runtime.
- ReAct relative to Input–Output: +6.7 percentage points in observed correctness and +6.12 seconds mean runtime.
- ReAct + Reflection relative to ReAct: +20.0 percentage points in observed correctness and -1.62 seconds mean runtime.

Each case uses one shared frozen objective and scoring implementation. Consistency measures repeated success or failure and therefore does not by itself imply correct behavior. The dataset includes five cases and mostly uncompressed PNG inputs. Size reductions reflect those inputs. Provider latency, output variability and schema failures are part of these observed workflows.

## Genuine demonstration records

| Session | Method | Outcome | Attempts | Evidence |
|---|---|---|---:|---|
| `25c539e3` | input_output | SUCCEEDED | 1 | [Trace](evidence/25c539e3-0f47-45a0-9f2a-6ae8b24058ba.json) · [PDF](evidence/25c539e3-0f47-45a0-9f2a-6ae8b24058ba.pdf) |
| `a12f76e2` | react_reflection | SUCCEEDED | 2 | [Trace](evidence/a12f76e2-939d-4565-90f0-133ce9c6b12d.json) · [PDF](evidence/a12f76e2-939d-4565-90f0-133ce9c6b12d.pdf) |
| `0f9b25bb` | tree_of_thought | SUCCEEDED | 2 | [Trace](evidence/0f9b25bb-eb25-4cdf-bd56-d885ff02c993.json) · [PDF](evidence/0f9b25bb-eb25-4cdf-bd56-d885ff02c993.pdf) |
| `65d354f2` | react_reflection | SUCCEEDED | 1 | [Trace](evidence/65d354f2-4b1d-4eb1-83ad-3c43d5be0638.json) · [PDF](evidence/65d354f2-4b1d-4eb1-83ad-3c43d5be0638.pdf) |
| `ed69b945` | react_reflection | SUCCEEDED | 2 | [Trace](evidence/ed69b945-20dc-4d59-a230-1c5f14dd1877.json) · [PDF](evidence/ed69b945-20dc-4d59-a230-1c5f14dd1877.pdf) |
| `affb8ac3` | react_reflection | SUCCEEDED | 1 | [Trace](evidence/affb8ac3-1030-49de-80d3-57b00ee7acd9.json) · [PDF](evidence/affb8ac3-1030-49de-80d3-57b00ee7acd9.pdf) |
| `d29b6817` | self_consistency | SUCCEEDED | 1 | [Trace](evidence/d29b6817-bef1-426d-aea1-9900042d9bb9.json) · [PDF](evidence/d29b6817-bef1-426d-aea1-9900042d9bb9.pdf) |
| `b26e21ac` | react | UNMET_CONSTRAINTS | 2 | [Trace](evidence/b26e21ac-8747-44de-820f-9a4158d60abd.json) · [PDF](evidence/b26e21ac-8747-44de-820f-9a4158d60abd.pdf) |
| `3f74ed47` | input_output | UNMET_CONSTRAINTS | 1 | [Trace](evidence/3f74ed47-1a1e-462d-bcf8-1981c8947b32.json) · [PDF](evidence/3f74ed47-1a1e-462d-bcf8-1981c8947b32.pdf) |
| `a403759f` | few_shot | SUCCEEDED | 1 | [Trace](evidence/a403759f-6dd0-4391-917b-78b4f2f72f36.json) · [PDF](evidence/a403759f-6dd0-4391-917b-78b4f2f72f36.pdf) |
| `eff4e786` | cot | SUCCEEDED | 1 | [Trace](evidence/eff4e786-1429-4f60-a0f1-3747b8345056.json) · [PDF](evidence/eff4e786-1429-4f60-a0f1-3747b8345056.pdf) |

Reasoning summaries come from validated structured outputs. Compression metrics are produced from decoded candidate files. The raw evidence preserves the model identifier, measurements, failed trials and sequence of observed events.

- [Complete benchmark ledger](evidence/comparison.json)
- [Comparison table in CSV](evidence/comparison.csv)
