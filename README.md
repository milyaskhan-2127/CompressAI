# CompressAI

CompressAI optimizes one JPEG, PNG, or WebP image per session. Five local agents produce structured plans with NVIDIA, execute Pillow tools, and measure the resulting files. The Agent Observatory exposes the actual messages, tool calls, measurements, and revisions.

## Run on Windows

Double-click `Start.cmd` in the project folder to start CompressAI and open it in your browser. Double-click `Stop.cmd` to shut it down. The server runs in the background at [http://127.0.0.1:8000](http://127.0.0.1:8000).

```cmd
Start.cmd
Stop.cmd
```

Use `Start.cmd --rebuild` after frontend changes, or `Start.cmd --no-browser` to start without opening a tab. The launcher writes server output to `workspace/launcher/compressai.log`. If you start the server manually with `scripts/start.ps1`, press **Ctrl+C** in that terminal to stop it.

On a fresh checkout, install Node.js 22 or newer, npm, and Python 3.12. `Start.cmd` runs the setup script if the virtual environment is missing and builds the frontend if needed. Configure the NVIDIA API key and model in the root `.env` to run live optimization. Settings can test a schema-validated completion. NVIDIA model availability depends on the account. This workspace uses `nvidia/nemotron-3.5-lightning-30b-a3b` with its documented thinking switch disabled for structured application decisions.

The server binds to loopback. It creates the database, runs the initial migration, and prepares the local datasets at startup. The first dataset build can take a few seconds. Image bytes, credentials, and absolute workspace paths stay on the device. Hosted inference receives structured objectives, image characteristics, and measured results.

## Use the workspace

1. Open **Optimization Studio** and choose an image or sample.
2. Set the target, constraints, and reasoning method.
3. Start the run and inspect the actual execution in **Agent Observatory**.
4. Open **Image Results** to compare decoded output, inspect constraints, and download an eligible file or execution report.
5. Use **Session History** to replay the same stored event sequence. Use **Evaluation Laboratory** to run common-case comparisons and export CSV or JSON.

## Verify

```powershell
./scripts/test.ps1
./scripts/evaluate.ps1
```

The benchmark starts 105 hosted runs using the supplied NVIDIA account, persists each outcome, and runs one measured trial at a time. The browser test suite uses local Chrome and a running frontend and backend. See the [verification guide](documentation/DEMONSTRATION.md).

- [Implementation plan](documentation/IMPLEMENTATION_PLAN.md)
- [Architecture and interfaces](documentation/ARCHITECTURE.md)
- [Soft Ocean Glass design](documentation/UI_DESIGN.md)
- [Evaluation protocol](documentation/EVALUATION.md)
- [Technical report and comparative results](documentation/TECHNICAL_REPORT.md)
- [Assignment traceability](documentation/TRACEABILITY.md)
- [Demonstration and verification](documentation/DEMONSTRATION.md)
- [Recorded demonstration evidence](documentation/evidence/SCENARIOS.md)
- [Contribution record](documentation/CONTRIBUTIONS.md)
