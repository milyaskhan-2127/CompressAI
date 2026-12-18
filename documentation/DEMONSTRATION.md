# Demonstration and verification

Start the built application, open Settings, and verify the NVIDIA connection. Use sample images from Studio for repeatable input and record each session ID.

| Scenario | How to reproduce | What to show |
|---|---|---|
| A. Successful optimization | Open Demonstration photograph or the screenshot and use Input–Output | Output dimensions, bytes, SSIM and download |
| B. Failure and improvement | Use the photograph with a tight size target and ReAct + Reflection | The measured failure, recommendation, actual new attempt and measurements |
| C. Short-term memory | Inspect an iterative session with a rejected duplicate proposal | The fingerprint lookup and the avoided repeated encoder action |
| D. Episodic memory | Run the Memory Explorer source graphic, then the same target once with and once without memory | Relevance, cited experience and resulting strategy |
| E. Self-consistency | Select CoT + Self-Consistency on the same input and objective | Separate request IDs, agreement groups and measured selection |
| F. Tree of Thought | Select Tree of Thought on an automatic-format objective with five attempts | Branches, measured results, pruning and winning candidate |
| G. ReAct | Run a challenging case requiring several attempts | Repeated Reason, Act, Observe and a documented stopping reason |
| H. Reflection | Inspect B in the Reasoning Lab | Explicit diagnosis, recommendation, revised action and outcome |
| I. Infeasible target | Select Infeasible demonstration with its one-byte target | Objective unmet, retained candidate and honest warning |
| J. Evaluation | Run the five evaluation cases against all seven methods with three repetitions | Runtime, correctness, consistency, steps, resource usage and export |

Use **Latest** and **Replay** to inspect a completed session at controlled playback speeds. Distinguish test-fixture outputs from NVIDIA runs. Before presenting B, C and D, verify that the required event evidence appeared in the selected run. A stochastic run can reach the target on its first attempt or ignore an experience. Select and document verified genuine traces for the demonstration.

## Browser tests

With the API and Vite dev server running:

```powershell
Set-Location frontend
npm.cmd run test:e2e
```

Set `COMPRESSAI_TEST_URL` when testing the built server on port 8000 and `COMPRESSAI_EVIDENCE_SESSION` to enable the successful-run replay and download test. The default browser channel is installed Chrome. Use `COMPRESSAI_BROWSER=msedge` for installed Edge.

## Release evidence

Collect session PDF or JSON reports from Image Results and comparison exports from the Evaluation Laboratory. The exported configuration and trace show model, source, execution time, decisions and measurement provenance. Store distributable extracts in a submission folder without private image uploads or credentials.
