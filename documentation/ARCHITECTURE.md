# Runtime design

```mermaid
flowchart LR
  UI[React workspace] --> API[FastAPI]
  API --> Run[Session scheduler and budgets]
  Run --> A[Image Analysis]
  A -->|Image profile| O[Optimization]
  O -->|Execution request| C[Compression]
  C -->|Candidate image ID| Q[Quality Evaluation]
  Q -->|Measured feedback| O
  O -->|Reflection request| R[Reflection]
  R -->|Recommendation| O
  O --> N[NVIDIA completion endpoint]
  R --> N
  C --> F[(Local image files)]
  Q --> F
  Run --> D[(SQLite events and artifacts)]
  D --> W[Ordered WebSocket stream]
  W --> UI
```

## Ownership and data flow

| Component | Decision or responsibility | Inputs and outputs |
|---|---|---|
| Image Analysis | Classifies the image and retrieves compatible memory | Decoder observations, category, entropy, edge density and matching experiences |
| Optimization | Plans, explores, adapts, and ranks | Objective, shared profile, measured attempts, policy-specific proposals and selected candidate |
| Compression | Checks hard permissions and runs the appropriate encoder | Validated strategy, original image reference, encoded candidate |
| Quality Evaluation | Measures and independently checks outcomes | Candidate and original, SSIM, PSNR, bytes, resolution and alpha checks |
| Reflection | Critiques measured failures and recommends a revision | Structured quality evidence, diagnosis, recommendation and reusable lesson |
| Scheduler | Starts and cancels sessions, enforces limits, serializes measured work | Lifecycle, active tasks, terminal records |
| Experiment runner | Freezes case–method–repetition combinations and persists each result | Evaluation manifest, trial ledger, comparison rows |

The direct bus gives each recipient an inbox. A sent event indicates the payload was queued. The received event indicates the recipient dequeued and processed it. The correlation identifier relates requests and responses. Shared state uses separate revisioned writes and field reads. Compression uses the Analysis Agent's shared profile to validate transparency and resolution constraints. This is distinct from the direct execution request.

## Storage and replay

```mermaid
erDiagram
  SESSIONS ||--o{ IMAGES : owns
  SESSIONS ||--o{ EVENTS : records
  EVENTS ||--o| ARTIFACTS : indexes
  SESSIONS o|--o{ EXPERIENCES : originates
  EVALUATIONS ||--o{ TRIALS : contains
  SESSIONS o|--o{ TRIALS : executes
```

SQLAlchemy and Alembic manage SQLite with WAL, foreign keys, ordered per-session events and case–method–repetition uniqueness. Typed event payloads consolidate tool, message, reflection, adaptation, state revision, and measurement records in the artifact table. A domain event and its associated artifact and lifecycle update commit together. Files remain separately addressable by generated identifiers. Permanent session removal cascades the trace and unlinks its origin from any surviving episodic memory.

The client reads saved events before connecting to the WebSocket, then de-duplicates by sequence. Reconnection uses the most recent received sequence. Recorded playback changes display pacing while retaining original timestamps. The application closes live connections when a terminal status has been flushed.

## Interfaces

REST uses `/api/v1`. FastAPI generates the typed [OpenAPI documentation](http://127.0.0.1:8000/docs) when running.

| Resource | Operations |
|---|---|
| Sessions | Create, upload, save objective, start, cancel, inspect history, replay events, export, remove |
| Images | Database-backed preview and download; explicitly acknowledge unmet constraints |
| Datasets | List reproducible cases, preview, create a configured draft |
| Memory | Search experiences and retrievals; remove one experience or clear reusable memory |
| Evaluation | Start, inspect, cancel, resume, export aggregate CSV or full JSON |
| Provider and settings | Discover hosted models, test structured inference, save local preferences |
| Coverage | Inspect execution-linked academic requirements |

WebSockets use `/ws/v1/sessions/{id}?after={sequence}` and `/ws/v1/evaluations/{id}`. Session messages carry ID, session ID, sequence, timestamp, type, agent when applicable, iteration, correlation ID, source, human summary, and a structured payload. Evaluation progress reports the number of recorded trials, the total, and the batch status.

Optimization and Reflection send application-authored prompts to the OpenAI-compatible chat endpoint using HTTPX. In this environment the SDK completion request timed out while direct HTTP requests could complete. The provider validates the JSON content with Pydantic and persists the validated fields and reported usage. It excludes the provider's private reasoning fields.

## Constraints and bounds

The server checks decoded format, single-frame status, byte and pixel limits, and color profile. Candidates are generated from the immutable original. A safe candidate decodes and preserves hard structural constraints. Objective success additionally requires a smaller file, applicable target bytes, and minimum SSIM. Candidate download applies the same distinction with explicit acknowledgement for an unmet objective.

Provider calls and retries consume the budget. Local image tools and cancellation are cooperative. An encoder already running can finish its current operation before the session stops. The service validates all registered encoder parameters server-side.
