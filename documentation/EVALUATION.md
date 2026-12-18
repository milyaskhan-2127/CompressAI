# Comparative evaluation protocol

Use the same five held-out cases in all seven methods. The generated case manifest records the objective, format, dimensions, bytes, SHA-256 hash, data split and provenance. Case order is shuffled with seed 20261218. Record one execution at a time to limit local contention, and report measured provider and local latency separately. Run three repetitions per method and case for 105 scheduled trials.

| Case | Objective | Minimum SSIM |
|---|---|---:|
| High-resolution photograph | Maximum quality within 45% of original bytes | 0.90 |
| Screenshot with text | Minimize width-preserved file size | 0.98 |
| Transparent logo | Minimize size with unchanged alpha plane | 0.99 |
| Detailed landscape | Maximum quality within 40% of original bytes | 0.92 |
| Digital illustration | Minimize file size while preserving resolution | 0.95 |

All cases preserve resolution by default. Few-shot example outcomes are measured locally before the comparison. Examples, memory-only images, and demo inputs have separate IDs and hashes. Live episodic memory reads and writes are disabled in the comparative run. The Memory Explorer supports a separate paired run.

## Dataset provenance

The photograph and landscape use the scikit-image astronaut and rocket datasets. The astronaut is resized deterministically to 1024 pixels per side. Coffee and Chelsea are distinct upstream photographs used in the example and demo splits. The screenshot, logo, illustration and their variants are rendered by the project's dataset generator. Pillow generates the PNGs at compression level 0 to create identical input files on the locked toolchain. Record that choice when interpreting size reductions. Upstream source details are in the [scikit-image data documentation](https://scikit-image.org/docs/stable/api/skimage.data.html).

## Measurements

- Correctness is the fraction of recorded runs that produced a decodable, smaller candidate satisfying all constraints.
- Consistency is the pairwise agreement on correct/incorrect outcomes within each case. Strategy agreement, within-case size standard deviation, and SSIM standard deviation provide additional context.
- Runtime is measured by the monotonic clock from active execution to termination, including inference, tool execution, and orchestration.
- Reasoning steps count explicit stages, branch decisions and aggregation, plus structured reflection summaries. The number is an application-level stage count.
- Resource usage includes provider calls, reported tokens, executed tools, attempts, branches, proposals, adaptations and reflections. An unavailable token count appears as missing.
- PSNR and SSIM use explicitly normalized sRGB at range 255. Alpha images are composited over two backgrounds for quality measurement, with separate exact transparency checks.
- Provider or tool failures are recorded in the ledger as execution failures. Incomplete or interrupted batches are labeled accordingly.

Analyze a finished export by comparing direct prompting with structured planning, Few-Shot CoT with zero-shot CoT, independent agreement with branch search, and ReAct with ReAct + Reflection. Summarize correctness and quality alongside time, attempts and provider calls. A repeated failure can have high consistency. Report the limited dataset and provider variability.
