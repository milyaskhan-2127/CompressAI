# CompressAI — Autonomous Multi-Agent Image Compression and Quality Optimization System

**Comprehensive Implementation Plan · Version 1.0**  
**Submission deadline — 18 December 2026**  
**Development model — One complete release milestone, three logical workstreams, one active contributor using Codex**

---

## 1. Executive summary

CompressAI will be a standalone, locally operated web application that uses **five independent intelligent agents, seven reasoning configurations, actual image-processing tools, persistent memory, and real-time agent visualization** to optimize images according to user-defined objectives.

Its distinguishing feature will be the **Live Agent Observatory**, where an evaluator can watch agents communicate, execute tools, observe results, identify unsuccessful decisions, adapt strategies, retrieve memories, and select an optimized image.

Every intelligent action must be connected to real execution and supported by inspectable evidence.

The complete product will include:

| Component | Commitment |
|---|---|
| Intelligent agents | 5 |
| Reasoning configurations | 7 |
| Assignment requirements | 13 |
| Application pages | 10 |
| Communication mechanisms | Direct messaging and shared state |
| Memory mechanisms | Short-term and persistent episodic |
| Minimum evaluation dataset | 5 common held-out cases |
| Planned comparative experiments | 105 runs |
| Demonstration scenarios | 10 |
| Database | SQLite |
| LLM provider | NVIDIA |
| Design system | Soft Ocean Glass |
| Deployment | Standalone local application |

All components belong to the same development milestone. No mandatory functionality will be deferred to a future release.

**Current workspace status:** The assignment PDF is present. No application source code, existing Git repository, or project environment configuration was found. Development will begin from a clean foundation after plan approval.

---

# Part I — Assignment and product requirements

## 2. Original assignment analysis

The authoritative academic requirements come from all three pages of [Assignment 3 — Agent-Based Modeling](../Assignment_3_Agent_Based_Modeling.pdf).

The detailed CompressAI product specification supplements those requirements through [CompressAI project brief](<../../../.codex/attachments/4d67d416-f33c-4f24-81e3-a7ccf4d0481e/Pasted text.txt>).

### 2.1 Academic conclusions

The original assignment requires:

- A real-world problem involving at least three interacting agents.
- Two or more communication mechanisms.
- Environment observation and internal-state updates.
- Adaptation and bounded decision-making loops.
- Six fundamental reasoning techniques.
- Seven experimental configurations, including ReAct with Reflection.
- Short-term and episodic memory that demonstrably affect decisions.
- At least one measurable improvement following feedback.
- Comparative evaluation using at least five identical test cases.
- Executable code, architecture diagrams, technical reporting, evidence, and live demonstration.

The proposed five-agent architecture satisfies the minimum agent count while assigning distinct responsibilities to each agent.

The assignment's CLO mentions RAG and vector databases. Its explicit implementation requirements allow the proposed structured SQLite memory mechanism. A separate vector database will therefore remain unnecessary for this project.

### 2.2 Assessment-driven priorities

| Assessment area | Weight | Implementation priority |
|---|---:|---|
| Multi-agent architecture, communication and observation | 15% | Independent agents, messages, observable execution |
| Adaptation and memory | 15% | Actual decision changes and persistent experience |
| Input–Output, CoT, Few-Shot, Self-Consistency and ToT | 25% | Five genuinely distinct workflows |
| ReAct and iterative execution | 15% | Real tool-based feedback loops |
| Reflection and improvement | 10% | Evidence-backed criticism and revision |
| Experimental comparison | 10% | Controlled experiments and interpretation |
| Code quality, documentation and demonstration | 10% | Maintainable implementation and complete evidence |

The assignment header states **20 total marks**, while the assessment table totals 100. The table will be treated as the relative weighting of assessment areas. No predicted marks will be assigned.

---

## 3. Product scope

### 3.1 Mandatory functionality

- Upload JPG, JPEG, PNG, and WebP images.
- Process one image per optimization session.
- Specify target size, minimum quality, output format, and permitted transformations.
- Select any of the seven reasoning configurations.
- Execute image compression locally.
- Observe five agents through a live interface.
- Inspect communication, memory, tool calls, and shared state.
- Compare candidates and download results.
- Inspect previous sessions and replay recorded executions.
- Run controlled comparative experiments.
- Export experimental and assignment evidence.
- Manage local settings and stored experiences.

### 3.2 Supporting functionality

- Responsive desktop-first layout.
- Keyboard accessibility.
- Reduced-motion preferences.
- Automatic session recovery after frontend reconnection.
- Configurable execution budgets.
- CSV and JSON exports.
- PDF execution reports.
- Assignment coverage dashboard.
- Local storage management.
- Reproducible demonstration presets.

### 3.3 Optional enhancements

These may be included within the milestone once mandatory acceptance criteria are satisfied.

- Dark appearance.
- Additional evaluation images beyond the common five.
- Manual step-through playback.
- Additional image-quality measurements.
- Expanded chart customization.

### 3.4 Explicit exclusions

No authentication system, cloud storage, paid supplementary services, model training, PDF compression, video processing, audio processing, general file compression, distributed microservices, or unrelated AI tools.

---

## 4. Functional and non-functional requirements

| ID | Requirement | Acceptance condition |
|---|---|---|
| FR-01 | Image ingestion | Valid supported images produce verified metadata |
| FR-02 | Objective configuration | Every selected constraint reaches the backend unchanged |
| FR-03 | Agent execution | Five independent agents participate according to configuration |
| FR-04 | Reasoning selection | Each method follows its documented execution policy |
| FR-05 | Live observability | Backend events populate all relevant UI panels |
| FR-06 | Quality measurement | Metrics originate from actual decoded files |
| FR-07 | Adaptation | Measured feedback can change the next strategy |
| FR-08 | Memory | Prior experience influences subsequent decisions |
| FR-09 | Output management | Valid candidates are downloadable |
| FR-10 | Historical inspection | Completed, unsuccessful, and cancelled sessions remain inspectable |
| FR-11 | Evaluation | Seven methods run against identical test cases |
| FR-12 | Evidence | Verified requirements link to genuine execution records |

### Non-functional targets

| Area | Target |
|---|---|
| Reliability | Bounded execution with explicit terminal states |
| Responsiveness | Local event publication to UI within 500 ms at the 95th percentile under normal demonstration load |
| Image limits | Configurable 25 MB upload limit and 25 megapixel decoded limit |
| Privacy | Images remain local and secrets remain backend-only |
| Accessibility | WCAG AA contrast targets and keyboard navigation |
| Reproducibility | Versioned prompts, recorded settings, dataset hashes and execution metadata |
| Maintainability | Typed interfaces, modular architecture and automated tests |
| Compatibility | Current Windows desktop browsers, with responsive smaller-screen layouts |
| Integrity | Original images remain immutable |
| Observability | No meaningful execution activity exists exclusively in terminal logs |

Performance targets will be measured during implementation. They are acceptance targets, not existing benchmark results.

---

# Part II — Technical architecture

## 5. Technology stack

### 5.1 Frontend

| Technology | Responsibility |
|---|---|
| React | Component-based application |
| TypeScript | Typed application contracts |
| Vite | Development server and production build |
| Tailwind CSS | Layout and reusable design tokens |
| CSS custom properties | Soft Ocean Glass surface system |
| Motion | Controlled transitions and micro-interactions |
| React Flow | Interactive agent network and reasoning trees |
| Recharts | Evaluation charts and metric trends |
| Lucide React | Consistent professional iconography |
| Zustand | Live session and interface state |
| TanStack Query | API data fetching and synchronization |
| React Router | Application navigation |
| React Hook Form and Zod | Validated configuration forms |
| Vitest and Testing Library | Component and state tests |
| Playwright | End-to-end browser verification |

### 5.2 Backend

| Technology | Responsibility |
|---|---|
| Python 3.12 | Application runtime |
| FastAPI | REST API and WebSockets |
| Uvicorn | Local application server |
| Pydantic | Agent, event, configuration and tool schemas |
| Asyncio | Agent scheduling and message delivery |
| SQLAlchemy | Database access |
| Alembic | Database migrations |
| SQLite and aiosqlite | Persistent local storage |
| Pillow | Image decoding, encoding and resizing |
| NumPy | Image arrays and numerical calculations |
| OpenCV Headless | Image analysis and complexity features |
| Scikit-image | SSIM and PSNR |
| OpenAI-compatible Python client | NVIDIA inference integration |
| ReportLab | Exportable technical execution reports |
| Pytest and HTTPX | Backend and integration tests |
| Ruff | Python quality checks |

Use a **modular monolith** with explicit agent orchestration. This keeps installation straightforward and allows students to explain every decision path during the demonstration.

### 5.3 Environment prerequisites

The current environment inspection found:

- Node.js 24.21.0 available.
- Git available.
- A bundled Python 3.12.14 runtime available.
- Standard `python` and `py` commands unavailable on the current PATH.
- No NVIDIA API key detected in the current environment.

The implementation must establish a project-specific Python virtual environment, verify installed image codec capabilities, and lock dependencies after compatibility checks.

Required configuration:

```dotenv
NVIDIA_API_KEY=
NVIDIA_BASE_URL=https://integrate.api.nvidia.com/v1
NVIDIA_MODEL=

DATABASE_URL=sqlite+aiosqlite:///./workspace/compressai.db
WORKSPACE_PATH=./workspace

MAX_UPLOAD_MB=25
MAX_IMAGE_PIXELS=25000000
MAX_ITERATIONS=5
MAX_LLM_CALLS=12
MAX_TOOL_CALLS=40
SESSION_TIMEOUT_SECONDS=180
```

The NVIDIA endpoint follows the [official NVIDIA LLM API reference](https://docs.api.nvidia.com/nim/reference/llm-apis). The selected account's model availability, structured output capabilities, quota, latency, and supported parameters must be verified before relying on them.

No API key will be committed, displayed in the UI, or stored in experiment evidence.

---

## 6. Complete system architecture

```mermaid
flowchart TB
    U[User or Evaluator]

    subgraph UI[React Application]
        ST[Optimization Studio]
        OB[Live Agent Observatory]
        RL[Reasoning Lab]
        IR[Image Results]
        ME[Memory Explorer]
        EV[Evaluation Laboratory]
        HI[History and Coverage]
    end

    subgraph API[FastAPI Application]
        REST[REST API]
        WS[WebSocket Gateway]
        OR[Execution Orchestrator]
        BUS[Typed Message Bus]
        SS[Shared State Manager]
        EP[Event Publisher]
    end

    subgraph MAS[Independent Agents]
        A[Image Analysis]
        C[Compression]
        Q[Quality Evaluation]
        O[Optimization]
        R[Reflection]
    end

    subgraph Services[Application Services]
        RE[Seven Reasoning Policies]
        MM[Memory Manager]
        TR[Validated Tool Registry]
        LL[NVIDIA Provider]
        EX[Experiment Runner]
    end

    subgraph Storage[Local Persistence]
        DB[(SQLite)]
        FS[(Image Workspace)]
    end

    U --> UI
    UI --> REST
    WS --> UI
    REST --> OR
    REST --> EX
    EX --> OR
    OR --> BUS
    BUS <--> MAS
    MAS <--> SS
    MAS --> RE
    MAS --> MM
    MAS --> TR
    RE --> LL
    MAS --> EP
    SS --> EP
    EP --> DB
    EP --> WS
    MM <--> DB
    TR <--> FS
    OR --> DB
```

### Architectural responsibilities

**Frontend** renders actual execution state and provides user interaction.

**Orchestrator** manages session lifecycle, scheduling, cancellation, budgets, and message routing.

**Agents** own domain-specific decisions.

**Reasoning policies** determine how strategies are generated, evaluated, and revised.

**Tool registry** executes explicitly permitted Python operations.

**Event service** records the evidence required for real-time rendering and historical replay.

**Memory service** controls temporary knowledge and reusable past experience.

**Experiment runner** invokes the same execution engine used by normal sessions.

---

# Part III — Multi-agent intelligence

## 7. Detailed agent architecture

Each agent will expose a typed execution interface containing:

- Identity and role.
- Current objective.
- Input schema.
- Available tools.
- Internal state.
- Permitted outgoing messages.
- Decision policy.
- Error behavior.
- Observable decision summary.

### 7.1 Agent responsibilities

| Agent | Independent decision | Tools | Primary output |
|---|---|---|---|
| Image Analysis | Classify image characteristics and identify relevant experience | Metadata, entropy, edges, transparency, memory retrieval | `ImageProfile` |
| Compression | Select permitted encoder implementation and validate execution parameters | JPEG, PNG, WebP, resizing, metadata handling | `CompressionCandidate` |
| Quality Evaluation | Accept or reject measured candidates against constraints | Decode verification, SSIM, PSNR, size and alpha verification | `QualityReport` |
| Optimization | Generate strategies, manage exploration and select revisions | NVIDIA reasoning, candidate ranking, memory lookup | `CompressionStrategy` |
| Reflection | Diagnose unsuccessful decisions and recommend evidence-based corrections | NVIDIA criticism, attempt comparison, memory eligibility assessment | `ReflectionReport` |

### 7.2 Agent-specific behavior

#### Agent 01 — Image Analysis

Collect:

- Dimensions and file size.
- Actual format and color mode.
- Alpha-channel properties.
- Aspect ratio.
- Entropy.
- Edge density.
- Color distribution.
- Estimated image category.
- Applicable previous experiences.

Select the relevant characteristics for subsequent planning. Reject unsupported inputs before compression begins.

#### Agent 02 — Compression

Receive a validated strategy, determine the allowed encoder configuration, and generate an actual candidate file.

If a proposed operation violates a hard constraint, reject the action and return a structured failure.

The agent must never execute arbitrary code returned by the model.

#### Agent 03 — Quality Evaluation

Independently decode candidate files, calculate metrics, validate constraints, and return an acceptance decision.

All numerical measurements come from local code.

#### Agent 04 — Optimization

Interpret the image profile, user objective, active reasoning configuration, and available evidence.

Generate candidate strategies, compare measured outcomes, respond to feedback, and maintain the best candidate.

#### Agent 05 — Reflection

Analyze the difference between expected and actual outcomes.

Identify causes such as excessive quality reduction, unsuitable conversion, unnecessary resizing, or ineffective compression.

Propose corrective strategies and assess whether an experience is useful for future sessions.

### 7.3 Agent communication diagram

```mermaid
flowchart LR
    A[Analysis Agent]
    O[Optimization Agent]
    C[Compression Agent]
    Q[Quality Agent]
    R[Reflection Agent]
    S[(Shared Working State)]
    M[(Episodic Memory)]

    A -->|Image profile| O
    O -->|Execution request| C
    C -->|Candidate generated| Q
    Q -->|Measured feedback| O
    Q -->|Failed constraints| R
    R -->|Recommended revision| O
    O -->|Revised strategy| C

    A <--> S
    O <--> S
    C <--> S
    Q <--> S
    R <--> S

    M -->|Relevant experience| A
    R -->|Reusable lesson| M
```

The orchestrator remains infrastructure. It will not centralize all intelligent decisions.

---

## 8. Communication architecture

### 8.1 Mechanism one — Direct messaging

Use an asynchronous internal message bus with independent agent inboxes.

Every message contains:

| Field | Purpose |
|---|---|
| `message_id` | Unique message identifier |
| `session_id` | Session isolation |
| `sender` | Originating agent |
| `receiver` | Intended agent |
| `type` | Message category |
| `iteration` | Associated execution iteration |
| `correlation_id` | Related request and response |
| `timestamp` | UTC creation time |
| `payload` | Validated structured information |
| `summary` | Concise user-readable description |
| `delivery_status` | Queued, delivered, processed or failed |

Supported message types include observations, strategy proposals, execution requests, tool results, quality reports, constraint violations, feedback, reflection, adaptation, memory operations, and completion.

A message must affect the receiving agent's decision or state when applicable. The UI must display the corresponding processing outcome.

### 8.2 Mechanism two — Shared working state

Shared state will contain:

```text
Session
 ├── User objective and constraints
 ├── Active reasoning configuration
 ├── Image profile
 ├── Agent statuses and current activities
 ├── Iteration and remaining budgets
 ├── Proposed strategies
 ├── Executed attempts
 ├── Quality measurements
 ├── Current best candidate
 ├── Failed strategies
 ├── Retrieved memories
 ├── Reflection and feedback
 └── Termination status
```

Every mutation must include:

- Responsible agent.
- Previous value and new value.
- State revision.
- Reason for the change.
- Iteration.
- Timestamp.
- Related event identifier.

Use session-level synchronization and revision checks to prevent conflicting mutations.

The Shared State Inspector will provide a readable field-level comparison with an optional JSON view.

---

## 9. End-to-end execution

The default full-intelligence configuration will be **ReAct + Reflection**.

```mermaid
sequenceDiagram
    actor U as User
    participant API as FastAPI
    participant A as Analysis
    participant M as Memory
    participant O as Optimization
    participant C as Compression
    participant Q as Quality
    participant R as Reflection
    participant E as Event Service

    U->>API: Upload image and objective
    API->>A: Analyze verified input
    A->>M: Retrieve relevant experiences
    M-->>A: Matching lessons and scores
    A->>O: Image profile and constraints

    loop Within execution budget
        O->>C: Validated strategy
        C->>Q: Actual candidate file
        Q->>Q: Measure and validate
        Q-->>O: Quality report

        alt Objective satisfied
            O->>E: Select result and terminate
        else Improvement possible
            Q->>R: Failed constraints
            R-->>O: Diagnosis and revision
            O->>M: Record unsuccessful attempt
        end
    end

    O->>M: Persist eligible experience
    O->>API: Final result and evidence
    API-->>U: Result and download options
```

Every operation in this sequence emits an observable event. The implementation will terminate the loop immediately when its configured stopping rule is reached.

### 9.1 Session lifecycle

```text
CREATED → VALIDATING → READY → RUNNING
                                  ├── SUCCEEDED
                                  ├── UNMET_CONSTRAINTS
                                  ├── CANCELLED
                                  └── FAILED
```

Additional transient states include waiting for inference, executing a tool, measuring, reflecting, adapting, and finalizing.

### 9.2 Execution budgets

| Limit | Default |
|---|---:|
| Compression attempts | 5 |
| LLM calls | 12 |
| Registered tool executions | 40 |
| Session timeout | 180 seconds |
| Consecutive non-improving iterations | 2 |
| Provider transport retries | 2 |
| Malformed response correction | 1 |

Count retries against the relevant overall budget.

Stop when:

- The objective has been achieved under the active policy.
- An execution limit is reached.
- No permitted unexplored strategy remains.
- Consecutive attempts stop producing meaningful improvements.
- The user cancels.
- An unrecoverable error occurs.

Maintain the best valid candidate throughout execution.

If no candidate satisfies all constraints, report the unmet objective honestly, identify failed constraints, and offer the best structurally safe candidate with a prominent warning. Never silently relax a hard constraint.

---

# Part IV — Reasoning configurations

## 10. Seven independently implemented reasoning workflows

All seven configurations share the same image tools, measurement functions, and objective definitions.

Their planning and decision mechanisms will differ.

```mermaid
flowchart TD
    IN[Verified image and objective]
    P[Image profile]
    IN --> P

    P --> IO[Direct strategy]
    P --> CT[Structured decision stages]
    P --> FS[Retrieved few-shot examples]
    P --> SC[Three independent proposals]
    P --> TT[Branch exploration]
    P --> RA[Reason Act Observe]
    P --> RR[Reason Act Observe Reflect]

    IO --> X[Execute and measure]
    CT --> X
    FS --> X
    SC --> AG[Aggregate proposals]
    AG --> X
    TT --> PR[Evaluate and prune branches]
    PR --> X

    RA --> T[Real tool execution]
    T --> O[Observation]
    O -->|Revise| RA

    RR --> RT[Real tool execution]
    RT --> RO[Measured observation]
    RO --> RF[Explicit reflection]
    RF -->|Adapt| RR

    X --> F[Final selection]
    O -->|Stop| F
    RO -->|Stop| F
```

### 10.1 Input–Output

**Purpose:** Establish the direct prompting baseline.

1. Supply the image profile and objective.
2. Request one structured compression strategy.
3. Validate the proposal.
4. Execute one compression attempt.
5. Measure and report the result.

No explicit intermediate reasoning stages, reflection, few-shot examples, or autonomous revision.

**Visualization:** Input → Strategy → Tool → Result.

### 10.2 Chain of Thought

Use structured, multi-stage decision support with explicit task-relevant summaries.

The output stages will cover:

1. Relevant image properties.
2. Constraint interpretation.
3. Strategy choice.
4. Parameter selection.
5. Expected outcome.

Execute the resulting strategy once.

The application records concise decision summaries and supporting evidence. It will not request or expose private model reasoning.

**Visualization:** A connected sequence of decision cards with expandable inputs and selected parameters.

### 10.3 Few-Shot CoT

Maintain a separate, versioned library of examples generated from actual image-processing experiments.

Select three relevant examples based on image characteristics and objective type.

Each example contains:

- Image characteristics.
- Constraints.
- Strategy.
- Actual measured outcome.
- Source identifier.
- Reusable lesson.

Run structured decision support with the selected examples and compare against the zero-shot CoT configuration under equivalent conditions.

**Visualization:** Example cards, similarity explanations, resulting strategy, and paired zero-shot comparison.

### 10.4 CoT + Self-Consistency

Generate three independent proposals using:

- Separate model requests.
- The same input evidence.
- No visibility into sibling responses.
- Controlled stochastic generation settings.

Group proposals by compatible strategy attributes, including encoder family, lossless mode, resizing choice, and quality ranges.

Select the highest-agreement valid group. Choose the actual proposal nearest its group's median continuous parameters. Resolve ties using constraint feasibility, followed by measured candidate quality when necessary.

Execute the selected proposal and retain the complete aggregation evidence.

**Visualization:** Three proposal columns, agreement matrix, selected group, aggregation justification, and measured result.

Self-consistency establishes agreement among independently generated decisions. It does not perform failure criticism.

### 10.5 Tree of Thought

Generate genuinely different permitted paths.

Possible branches include:

- JPEG with resolution preservation.
- WebP lossy encoding.
- Lossless WebP.
- PNG optimization.
- Controlled resizing when permitted.

Default limits:

| Property | Limit |
|---|---:|
| Initial branches | 3 |
| Maximum decision depth | 2 |
| Maximum measured candidates | 5 |
| Maximum expanded surviving branches | 2 |

Evaluate actual candidates, prune branches that violate constraints or are dominated by better measured alternatives, and expand promising branches with refined parameters.

Retain rejected branches and rejection reasons.

**Visualization:** Interactive tree with objective root, strategy nodes, measured branches, eliminated paths, and highlighted final selection.

### 10.6 ReAct

Execute a genuine iterative cycle:

1. **Reason** — Select a permitted next action using current observations.
2. **Act** — Execute the actual image-processing tool.
3. **Observe** — Measure the result.
4. **Update** — Use new evidence to determine the next action.
5. **Terminate or repeat.**

The Optimization Agent adapts directly from observed feedback. The independent Reflection Agent remains inactive.

**Visualization:** Expandable Reason–Act–Observe cycles with current budget and measured improvement.

### 10.7 ReAct + Reflection

Extend ReAct with explicit independent criticism.

After an unsuccessful or demonstrably suboptimal candidate:

1. Quality identifies measured weaknesses.
2. Reflection analyzes the failure.
3. Reflection produces a corrective recommendation.
4. Optimization selects a revised strategy.
5. Compression executes the revision.
6. Quality measures whether the revision improved the result.

**Visualization:** Previous strategy → Measured failure → Reflection → Revised strategy → Actual improvement.

### 10.8 Configuration capability matrix

| Configuration | Structured stages | Examples | Independent proposals | Branch exploration | Feedback loop | Reflection |
|---|---|---|---|---|---|---|
| Input–Output | — | — | — | — | — | — |
| CoT | Yes | — | — | — | — | — |
| Few-Shot CoT | Yes | Yes | — | — | — | — |
| Self-Consistency | Yes | — | Yes | — | — | — |
| ToT | Yes | — | — | Yes | Branch evaluation | — |
| ReAct | Yes | — | — | — | Yes | — |
| ReAct + Reflection | Yes | — | — | — | Yes | Yes |

The UI will explicitly identify inactive capabilities. Experimental baselines will never receive hidden advanced reasoning functionality.

---

# Part V — Image processing and optimization

## 11. Image-processing methodology

### 11.1 Input validation

Before creating a runnable session:

- Verify extension and actual decoded format.
- Reject corrupted or unsupported files.
- Reject animated and multi-frame images with an explanatory message.
- Enforce byte and decoded-pixel limits.
- Apply EXIF orientation consistently.
- Normalize supported color profiles to a consistent sRGB representation.
- Detect transparency.
- Generate a unique internal filename.
- Preserve the immutable original.

Treat filenames and embedded metadata as untrusted input.

### 11.2 Registered image tools

| Tool | Parameters | Purpose |
|---|---|---|
| `inspect_image` | Image reference | Verified metadata |
| `analyze_complexity` | Image reference | Entropy and edge features |
| `encode_jpeg` | Quality 10–95, optimization, progressive mode | Photographic compression |
| `encode_png` | Compression level 0–9, optimization | Lossless PNG encoding |
| `encode_webp` | Quality 1–100, method 0–6 | Lossy WebP |
| `encode_webp_lossless` | Effort and method | Lossless WebP |
| `resize_image` | Validated dimensions | Permitted resolution reduction |
| `measure_quality` | Original and candidate | SSIM and PSNR |
| `validate_candidate` | Candidate and constraints | Integrity and objective verification |
| `compare_candidates` | Measured candidate IDs | Deterministic ranking |

Encoding capabilities and parameter behavior will be verified against [Pillow's image format documentation](https://pillow.readthedocs.io/en/stable/handbook/image-file-formats.html).

Every candidate will be generated from the normalized original to avoid accumulating compression artifacts.

### 11.3 Quality measurements

| Metric | Definition |
|---|---|
| Original size | Original file bytes |
| Output size | Actual candidate bytes |
| Size reduction | `(original − output) / original × 100` |
| Compression ratio | `original bytes / output bytes` |
| SSIM | Structural similarity |
| PSNR | Peak signal-to-noise ratio in dB |
| Resolution retention | Candidate pixel count divided by original pixel count |
| Alpha preservation | Verified transparency retention |
| Processing duration | Measured elapsed execution time |
| Candidate validity | Successful decoding and applicable constraint checks |

Use explicit data ranges and channel handling following the [Scikit-image measurement documentation](https://scikit-image.org/docs/stable/api/skimage.metrics.html).

#### Comparison policy

- Compare equivalent sRGB representations.
- Use an explicit 8-bit data range of 255.
- For resized candidates, restore candidate dimensions to the original comparison grid using a documented high-quality resampling method.
- Report resolution changes separately.
- Compare transparent images over both dark and light backgrounds and use the lower SSIM.
- Validate the alpha channel independently against the appropriately resized reference.
- Reject a candidate that loses required transparency.
- Represent mathematically infinite PSNR as a labeled lossless-equivalence value in JSON and UI.
- Reject inputs too small for the supported SSIM comparison window during validation.

SSIM will be explained as a structural similarity metric rather than a complete measure of visual perception.

### 11.4 Optimization objectives

Two selectable objectives will be implemented.

#### Objective A — Maximum quality within target size

1. Reject invalid candidates.
2. Enforce mandatory format, size, resolution, transparency, and minimum-quality constraints.
3. Prefer higher SSIM.
4. Resolve ties using retained resolution, PSNR, and smaller output size.

#### Objective B — Minimum size above minimum quality

1. Reject invalid candidates.
2. Enforce minimum SSIM and all other hard constraints.
3. Prefer smaller file size.
4. Resolve ties using SSIM, retained resolution, and PSNR.

For unsuccessful runs, rank safe alternatives by the number of failed objective constraints followed by normalized violation magnitude. Structurally unsafe results are never downloadable.

### 11.5 Default Studio configuration

- Objective — Maximum quality within target size.
- Target — 60% of original file size, editable.
- Minimum SSIM — 0.90.
- Output format — Automatic.
- Preserve resolution — Enabled.
- Preserve transparency — Enabled when applicable.
- Reasoning — ReAct + Reflection.
- Episodic memory — Enabled for the full interactive configuration.
- Maximum attempts — Five.

Input format restrictions will prevent incompatible choices, such as requiring transparency while forcing JPEG output.

---

# Part VI — Memory and persistent storage

## 12. Memory architecture

CompressAI will maintain three distinct forms of information.

| Layer | Lifetime | Purpose |
|---|---|---|
| Shared working state | Current execution | Coordination |
| Short-term memory | Current optimization session | Decisions based on previous attempts |
| Episodic memory | Across independent sessions | Reusable successful and unsuccessful experiences |

Historical auditing remains separate from reusable memory.

```mermaid
flowchart TD
    A[Image observation]
    B[Short-term memory]
    C[Strategy selection]
    D[Compression and measurement]
    E{Constraints satisfied?}
    F[Record unsuccessful attempt]
    G[Reflection or feedback]
    H[Adapt strategy]
    I[Select result]
    J{Reusable experience?}
    K[(SQLite episodic memory)]
    L[Record skip reason]
    N[Future session]
    M[Similarity retrieval]

    A --> B
    B --> C
    C --> D
    D --> E
    E -->|No| F
    F --> G
    G --> H
    H --> B
    E -->|Yes or budget exhausted| I
    I --> J
    J -->|Yes| K
    J -->|No| L
    N --> M
    K --> M
    M --> C
```

### 12.1 Short-term memory

Store:

- Original observations and objective.
- Attempted strategy fingerprints.
- Previous tool results.
- Failed constraints.
- Current best candidate.
- Feedback and reflection summaries.
- Remaining execution limits.

Canonical fingerprints will include encoder, quality, resolution, lossless mode, and relevant transformation settings.

Iterative agents must check these fingerprints before requesting another attempt. Repeated failed actions must be rejected or explicitly justified by changed conditions.

The UI will expose creation, reads, updates, and session closure.

### 12.2 Episodic memory

Each reusable experience will include:

- Source session.
- Image profile.
- Objective and constraint snapshot.
- Strategy parameters.
- Actual outcome.
- Successful or unsuccessful classification.
- Reflection summary where applicable.
- Reusable lesson.
- Creation timestamp.
- Retrieval and influence history.

### 12.3 Similarity retrieval

Use structured matching in SQLite followed by deterministic scoring in Python.

| Feature | Weight |
|---|---:|
| Image category | 20% |
| Transparency compatibility | 15% |
| Original format | 10% |
| Dimensions and aspect ratio | 15% |
| Entropy and edge density | 15% |
| Optimization objective | 15% |
| Target reduction and minimum SSIM | 10% |

Normalize numerical features to comparable similarity scores.

Exclude experiences incompatible with mandatory requirements.

Return up to three relevant experiences above a default 0.70 similarity threshold. Record the individual feature contributions.

### 12.4 Memory eligibility

Save an experience when it contains:

- A genuine, validated successful outcome.
- A verified improvement after an unsuccessful attempt.
- A measured failure with a reusable, specific lesson.

Skip:

- Corrupt inputs.
- Cancelled runs without useful measured evidence.
- Unvalidated model proposals.
- Duplicate experiences without additional useful information.
- Test fixtures.
- Held-out experimental runs during comparative evaluation.

The Memory Explorer will display saved and skipped records with reasons.

### 12.5 Demonstrating memory influence

A controlled experiment will use:

1. A genuine memory-building session.
2. A separate, relevant image.
3. A run with episodic retrieval disabled.
4. A run with the same configuration and relevant memory enabled.
5. A comparison of selected strategies, applied lessons, attempts, quality, and execution cost.

The implementation must record which retrieved experience was actually used. Retrieval alone cannot establish influence.

---

## 13. SQLite database design

### 13.1 Schema conventions

- Primary identifiers — UUID strings stored as `TEXT`.
- Timestamps — UTC ISO-8601 strings.
- Sizes and counts — `INTEGER`.
- Quality and similarity scores — `REAL`.
- Boolean values — constrained `INTEGER`.
- Flexible validated payloads — JSON serialized as `TEXT`.
- Image data — controlled local file references.
- Foreign keys enabled.
- SQLite WAL mode with bounded write transactions.
- Migration management through Alembic.

### 13.2 Entity definitions

Every table has a primary key unless a composite key is explicitly specified.

| Entity | Important fields |
|---|---|
| `sessions` | status, reasoning mode, timestamps, termination reason, best candidate, configuration snapshot |
| `images` | session FK, role, relative path, SHA-256, format, dimensions, bytes, profile |
| `objectives` | session FK, objective, size limit, minimum SSIM, permitted formats, resolution and alpha rules |
| `agents` | stable agent identifier, role, capabilities |
| `agent_states` | session FK, agent FK, revision, status, state payload |
| `messages` | session FK, sender, receiver, correlation ID, type, payload, delivery state |
| `events` | session FK, sequence, type, agent FK, iteration, payload, timestamp |
| `tool_executions` | session FK, agent FK, tool, parameters, status, start and duration, output |
| `strategies` | session FK, policy, parameters, fingerprint, parent strategy |
| `attempts` | session FK, strategy FK, image FK, iteration, status, execution time |
| `quality_measurements` | attempt FK, SSIM, PSNR, byte reduction, alpha status, violations |
| `reasoning_runs` | session FK, method, prompt version, model, settings, usage |
| `reasoning_candidates` | reasoning run FK, strategy FK, proposal index, aggregation score |
| `tree_nodes` | reasoning run FK, parent node FK, strategy FK, depth, evaluation, pruning reason |
| `reflections` | session FK, attempt FK, diagnosis, recommendation, evidence |
| `adaptations` | previous strategy FK, revised strategy FK, trigger, reflection FK, outcome |
| `state_revisions` | session FK, revision, agent FK, field changes, reason |
| `short_term_memory` | session FK, entry type, fingerprint, content, lifecycle |
| `experiences` | source session FK, profile, strategy, measurements, lesson, eligibility status |
| `memory_retrievals` | session FK, experience FK, relevance, applied status, decision impact |
| `feedback` | session FK, source, related attempt, content |
| `evaluation_cases` | dataset split, image reference, SHA-256, objective, provenance |
| `evaluation_runs` | name, configuration, repetitions, environment, status |
| `evaluation_results` | evaluation FK, case FK, session FK, method, repetition, metrics |
| `settings` | setting key, validated value, update time |
| `verification_evidence` | requirement ID, session or test reference, evidence type, verification result |

### 13.3 Entity relationship diagram

```mermaid
erDiagram
    SESSIONS ||--|| OBJECTIVES : defines
    SESSIONS ||--o{ IMAGES : contains
    SESSIONS ||--o{ EVENTS : records
    SESSIONS ||--o{ MESSAGES : exchanges
    SESSIONS ||--o{ AGENT_STATES : maintains
    AGENTS ||--o{ AGENT_STATES : owns
    AGENTS ||--o{ TOOL_EXECUTIONS : executes
    SESSIONS ||--o{ TOOL_EXECUTIONS : tracks
    SESSIONS ||--o{ STATE_REVISIONS : updates
    SESSIONS ||--o{ STRATEGIES : proposes
    STRATEGIES ||--o{ ATTEMPTS : produces
    IMAGES ||--o| ATTEMPTS : represents
    ATTEMPTS ||--o| QUALITY_MEASUREMENTS : receives
    ATTEMPTS ||--o{ REFLECTIONS : triggers
    REFLECTIONS o|--o{ ADAPTATIONS : recommends
    STRATEGIES ||--o{ ADAPTATIONS : revises
    SESSIONS ||--o{ REASONING_RUNS : performs
    REASONING_RUNS ||--o{ REASONING_CANDIDATES : generates
    REASONING_RUNS ||--o{ TREE_NODES : explores
    TREE_NODES o|--o{ TREE_NODES : branches
    SESSIONS ||--o{ SHORT_TERM_MEMORY : remembers
    SESSIONS ||--o{ EXPERIENCES : creates
    EXPERIENCES ||--o{ MEMORY_RETRIEVALS : matches
    SESSIONS ||--o{ MEMORY_RETRIEVALS : retrieves
    SESSIONS ||--o{ FEEDBACK : receives
    EVALUATION_RUNS ||--o{ EVALUATION_RESULTS : aggregates
    EVALUATION_CASES ||--o{ EVALUATION_RESULTS : evaluates
    SESSIONS ||--o| EVALUATION_RESULTS : supplies
    SESSIONS o|--o{ VERIFICATION_EVIDENCE : demonstrates
```

### 13.4 Indexes and persistence

Create unique indexes for:

- Session and event sequence.
- Session and state revision.
- Session and attempt number.
- Evaluation run, test case, method, and repetition.

Create lookup indexes for message correlation, agent activity, experience category, session status, timestamps, and image hashes.

Persist a domain change and its associated event within one transaction. Publish the committed event afterward.

### 13.5 Storage management

```text
workspace/
├── compressai.db
├── sessions/
│   └── {session-id}/
│       ├── original/
│       ├── candidates/
│       └── exports/
├── experiments/
├── reports/
└── temporary/
```

Use generated identifiers and validated file references.

Cleanup removes abandoned temporary files. Permanent session deletion and memory clearing require explicit confirmation through the application. Deleting reusable memory must not silently erase unrelated historical evidence.

---

# Part VII — Real-time observability and APIs

## 14. Event-driven observability

The event service is central to the architecture.

```mermaid
flowchart LR
    A[Agent or Tool]
    V[Validate Event]
    T[Database Transaction]
    D[(SQLite Event Store)]
    W[WebSocket Publisher]
    S[Frontend Event Store]
    G[Agent Network]
    C[Conversation]
    I[Inspectors]
    H[Timeline]
    R[Historical Replay]

    A --> V
    V --> T
    T --> D
    T --> W
    W --> S
    S --> G
    S --> C
    S --> I
    S --> H
    D --> R
    R --> S
```

### 14.1 Event contract

Every event will contain:

```text
event_id
schema_version
session_id
sequence_number
event_type
timestamp
agent_id
iteration
correlation_id
execution_source
summary
payload
```

Execution source distinguishes live NVIDIA runs, automated fixtures, development data, and replayed recordings.

### 14.2 Event taxonomy

| Group | Events |
|---|---|
| Session | Created, started, completed, cancelled, failed, objective unmet |
| Agent | Started, status changed, decision produced, completed |
| Observation | Image analyzed, measurement collected |
| Communication | Message sent, delivered, processed, failed |
| Shared state | State updated, revision committed |
| Tools | Started, completed, failed |
| Reasoning | Example selected, proposal created, aggregation completed |
| Branching | Branch created, evaluated, pruned, selected |
| Quality | Candidate measured, constraint passed, constraint failed |
| Feedback | Feedback received, reflection created, strategy revised |
| Memory | Created, read, updated, retrieved, applied, saved, skipped |
| Iteration | Started, completed, budget changed |
| Evaluation | Experiment started, run completed, progress updated, experiment completed |

### 14.3 Reconnection and replay

- Allocate monotonically increasing sequence numbers per session.
- Retain the latest processed sequence in the frontend.
- Request missed events after reconnection.
- Ignore previously processed event IDs.
- Detect sequence gaps and request reconciliation.
- Load snapshots for large histories.
- Reconstruct the session using the same frontend event reducer.
- Provide replay speed settings of 0.5×, 1×, 2×, and 4×.

Replay must show a persistent **Recorded Session** label and preserve the original measured execution times.

---

## 15. REST API and WebSocket interfaces

Use `/api/v1` as the API prefix.

### 15.1 Session endpoints

| Method | Endpoint | Function |
|---|---|---|
| POST | `/sessions` | Create draft session |
| POST | `/sessions/{id}/image` | Upload and validate one image |
| PUT | `/sessions/{id}/objective` | Save objective and configuration |
| POST | `/sessions/{id}/start` | Start execution |
| POST | `/sessions/{id}/cancel` | Request safe cancellation |
| GET | `/sessions/{id}` | Current session snapshot |
| GET | `/sessions/{id}/events` | Ordered events after a sequence |
| GET | `/sessions/{id}/messages` | Agent communication |
| GET | `/sessions/{id}/state` | Shared-state snapshot and revisions |
| GET | `/sessions/{id}/attempts` | Measured candidate history |
| GET | `/sessions/{id}/reasoning` | Reasoning artifacts |
| GET | `/sessions/{id}/results` | Final decision and measurements |
| GET | `/sessions/{id}/report` | Export execution evidence |
| GET | `/sessions` | Search and filter historical sessions |
| DELETE | `/sessions/{id}` | Confirmed session removal |

### 15.2 Image, memory and experiment endpoints

| Method | Endpoint | Function |
|---|---|---|
| GET | `/images/{id}/preview` | Safe image preview |
| GET | `/images/{id}/download` | Download an eligible image |
| GET | `/memory/experiences` | Search episodic experiences |
| GET | `/memory/experiences/{id}` | Inspect source and lesson |
| GET | `/memory/retrievals` | Inspect retrieval and influence |
| DELETE | `/memory/experiences/{id}` | Remove a reusable experience |
| DELETE | `/memory/experiences` | Confirmed memory clearing |
| GET | `/evaluation/cases` | Available benchmark cases |
| POST | `/evaluation/runs` | Create experiment |
| GET | `/evaluation/runs/{id}` | Progress and results |
| POST | `/evaluation/runs/{id}/cancel` | Stop pending experimental work |
| GET | `/evaluation/runs/{id}/export` | CSV or JSON comparison |
| GET | `/coverage` | Assignment evidence and status |
| GET | `/settings` | Safe application configuration |
| PATCH | `/settings` | Update supported preferences |
| POST | `/providers/nvidia/test` | Validate configured provider |
| GET | `/health` | Local application health |

### 15.3 WebSocket routes

```text
/ws/v1/sessions/{session_id}?after={sequence}
/ws/v1/evaluations/{evaluation_id}?after={sequence}
```

REST endpoints control execution. WebSockets deliver ordered updates.

Downloads resolve database-backed image identifiers. The browser cannot supply arbitrary local filesystem paths.

---

# Part VIII — Premium Soft Ocean Glass interface

## 16. Visual design direction

The application will use a sophisticated **Soft Ocean Glass** system inspired by Apple Liquid Glass.

The intended appearance is calm, technical, spacious, and visually comfortable for extended academic demonstrations and everyday optimization.

### 16.1 Core color system

| Token | Color | Application |
|---|---|---|
| Ocean background | `#C5D3E0` | Main application canvas |
| Glass surface | `#D6E1EB` | Floating panels |
| Secondary surface | `#C2D3E3` | Nested controls, inactive elements |
| Subtle border | `#B1C4D5` | Panel edges and separators |
| Primary accent | `#326DA3` | Actions, selected controls, focus |
| Primary text | `#203B55` | Headings and body text |
| Secondary text | `#526D85` | Large secondary labels and suitable contrast contexts |
| Accessible muted text | `#38556F` | Small descriptions and secondary body text |
| Light foreground | `#F1F6FB` | Primary-button text and subtle highlights |

The requested secondary text `#526D85` measures approximately 4.07:1 against the glass surface and 3.54:1 against the background. It will remain part of the palette, with `#38556F` used where small text needs additional contrast.

This preserves the requested appearance while targeting the [WCAG AA contrast requirements](https://www.w3.org/WAI/WCAG22/Understanding/contrast-minimum.html).

### 16.2 Distinct agent identities

| Agent | Accent | Color character | Icon |
|---|---|---|---|
| Image Analysis | `#4478A3` | Ocean blue | Scan |
| Compression | `#367C78` | Muted teal | Minimize |
| Quality Evaluation | `#527A57` | Sage green | Shield check |
| Optimization | `#75659B` | Dusty violet | Sliders |
| Reflection | `#9A694C` | Soft terracotta | Refresh |

Agent colors will appear consistently across:

- Graph connections.
- Node outlines.
- Conversation avatars.
- Tool execution indicators.
- Timeline markers.
- Memory attribution.
- Reasoning diagrams.

Every identity will also have a label and icon so color is never the only distinguishing signal.

### 16.3 Glass materials

| Material | Specification |
|---|---|
| Main panels | 70–85% glass surface opacity |
| Floating inspectors | 85–94% surface opacity |
| Backdrop blur | 14–24 px |
| Panel borders | 1 px muted translucent blue-gray |
| Reflections | Restrained upper-edge highlight |
| Shadows | Diffused blue-gray shadows with low opacity |
| Main corners | 20–24 px |
| Small controls | 10–14 px |
| Pill controls | Fully rounded where appropriate |

Use solid muted fallback surfaces where backdrop filtering is unavailable or transparency reduces readability.

Avoid pure white backgrounds, bright gradients, neon effects, excessive glow, generic dashboard tiles, and decorative robot illustrations.

### 16.4 Typography and spacing

- Inter variable font, locally bundled.
- System font fallback.
- Page headings — 28–32 px.
- Section headings — 18–22 px.
- Body text — 14–16 px.
- Supporting labels — 13–14 px.
- Tabular numerals for metrics.
- Monospace reserved for technical data inspection.
- Four-pixel spacing foundation.
- Consistent 16–24 px panel padding.

### 16.5 Motion design

| Interaction | Duration |
|---|---:|
| Hover and focus | 120–160 ms |
| Button feedback | 100–140 ms |
| Panel appearance | 180–240 ms |
| Inspector expansion | 220–280 ms |
| Agent communication | 350–600 ms |
| Page transition | 180–240 ms |

A connection animation must correspond to a genuine recorded message. No artificial activity indicators will simulate agent work.

Reduced-motion mode replaces movement with clear static state changes.

---

## 17. Application information architecture

```text
CompressAI
│
├── Workspace
│   ├── Overview
│   ├── Optimization Studio
│   ├── Agent Observatory
│   └── Image Results
│
├── Intelligence
│   ├── Reasoning Lab
│   └── Memory Explorer
│
├── Experiments
│   ├── Evaluation Laboratory
│   └── Session History
│
├── Academic
│   └── Assignment Coverage
│
└── Settings
```

### Main application shell

- Floating left navigation rail with collapsible labels.
- Slim glass top bar showing page title, active session, and provider status.
- Central workspace with adaptable glass panels.
- Contextual right inspector where relevant.
- No unnecessary marketing header.
- No artificial usage statistics.
- Dedicated empty, loading, error, and disconnected states.

---

## 18. Page-by-page UI specifications

### Page 01 — Overview

**Route:** `/`

Provide a concise summary of real application activity.

Components:

- Start New Optimization action.
- Recent sessions with image thumbnails.
- Completed optimizations.
- Success rate.
- Average size reduction and SSIM.
- Five-agent availability.
- Recent reusable memories.
- Latest evaluation summary.
- Assignment verification progress.

A fresh installation will show an intentional empty state with guidance for the first optimization.

### Page 02 — Optimization Studio

**Route:** `/studio`

The primary image-processing workspace.

```text
┌───────────────────────────────────────────────────────────┐
│ Optimization Studio                     New Session       │
├──────────────────────────────┬────────────────────────────┤
│                              │ Optimization objective     │
│                              │ Target file size           │
│      Image upload            │ Minimum SSIM               │
│      and preview             │ Output format              │
│                              │ Preserve resolution        │
│                              │ Preserve transparency      │
├──────────────────────────────┤ Reasoning configuration    │
│ Image metadata               │ Memory preferences         │
│ Dimensions • Format • Size   │ Advanced execution limits  │
├──────────────────────────────┴────────────────────────────┤
│ Constraint summary                       Start Optimization│
└───────────────────────────────────────────────────────────┘
```

Features:

- Drag-and-drop and file selection.
- Original preview.
- Live constraint validation.
- Human-readable target-size calculations.
- Seven reasoning configuration cards.
- Explanation of enabled and inactive features.
- Advanced limits drawer.
- Start, cancel, and reset controls.

Starting an optimization will open the active Agent Observatory session.

### Page 03 — Live Agent Observatory

**Route:** `/observatory/:sessionId`

This is the central product experience and the most important academic demonstration page.

```text
┌────────────────────────────────────────────────────────────────┐
│ Live Agent Observatory   Iteration 2/5   Elapsed   Cancel      │
├─────────────────────────────────────────┬──────────────────────┤
│                                         │ Agent Inspector      │
│           Image Analysis                │                      │
│                  ↓                      │ Current task         │
│  Reflection ← Optimization → Compression│ Received information │
│       ↑                       ↓         │ Decision summary     │
│       └──── Quality Evaluation          │ Available tools      │
│                                         │ Memory and errors    │
├─────────────────────────────────────────┤                      │
│ Conversation | Tools | State | Memory   │                      │
│                                         │                      │
│ Actual agent communication and events   │                      │
├─────────────────────────────────────────┴──────────────────────┤
│ Iteration 1 ─── Iteration 2 ─── Next attempt ─── Final result │
└────────────────────────────────────────────────────────────────┘
```

#### Interactive agent network

Five connected glass nodes displaying:

- Name and identity.
- Current status.
- Active operation.
- Current iteration.
- Tool count.
- Latest message.

Selecting an agent opens its inspector. Directional animated connections follow actual message delivery.

#### Conversation panel

Display sender, receiver, time, iteration, message category, summary, delivery status, and expandable payload.

Support searching and filtering by agents, iterations, observations, tools, reflection, adaptation, feedback, and memory.

#### Agent inspector

Display the selected agent's:

- Role and objective.
- Internal state.
- Current decision.
- Received inputs.
- Tools and output.
- Sent and received messages.
- Relevant memory.
- Errors and recovery.

#### Tool panel

Show actual function names, validated parameters, input references, durations, output summaries, and execution failures.

#### Shared State Inspector

Display state changes, responsible agents, revision numbers, previous values, updated values, and decision consequences.

#### Memory panel

Show short-term reads, failure avoidance, retrieved experiences, relevance scores, applied lessons, and persistence outcomes.

#### Iteration timeline

Each expandable iteration includes strategy, generated image, bytes, SSIM, PSNR, failed constraints, reflection, adaptation, and outcome.

The user can select earlier iterations while execution continues. A Follow Latest control restores automatic focus.

### Page 04 — Reasoning Lab

**Route:** `/reasoning`

A dedicated educational and experimental workspace.

| Method | Visualization |
|---|---|
| Input–Output | Direct execution pipeline |
| CoT | Structured decision-stage cards |
| Few-Shot CoT | Example selection and influence |
| Self-Consistency | Independent proposal comparison |
| Tree of Thought | Interactive branching graph |
| ReAct | Repeated Reason–Act–Observe cycles |
| ReAct + Reflection | Failure-to-improvement comparison |

Allow users to inspect real historical executions, start a configuration-specific run, and compare methods using identical input objectives.

### Page 05 — Image Results

**Route:** `/results/:sessionId`

- Interactive original and optimized image comparison.
- Draggable before-and-after slider.
- Synchronized zoom and pan.
- Full-size image viewer.
- Original and resulting file sizes.
- Compression ratio and reduction.
- SSIM and PSNR.
- Format, dimensions, transparency.
- Constraint checklist.
- Winning strategy and originating iteration.
- Termination explanation.
- Alternative candidate gallery.
- Image and report downloads.

An unmet objective will display an explicit warning and failed-constraint explanation.

### Page 06 — Memory Explorer

**Route:** `/memory`

Three primary views:

1. Current-session memory.
2. Episodic experiences.
3. Retrieval and decision influence.

Provide searchable experience cards, source-session links, measured outcomes, relevance breakdowns, applied lessons, and controlled memory-on versus memory-off comparisons.

Include confirmation-protected clearing controls.

### Page 07 — Evaluation Laboratory

**Route:** `/evaluation`

Provide:

- Dataset selection.
- Seven-configuration selection.
- Repetition controls.
- Experiment budget estimates.
- Start and cancel controls.
- Live batch progress.
- Successful and unsuccessful run counts.
- Assignment comparison table.
- Resource usage comparison.
- Quality versus size scatter chart.
- Runtime and reasoning-step charts.
- Individual execution drill-down.
- CSV and JSON exports.

Incomplete experiments remain explicitly identified.

### Page 08 — Session History

**Route:** `/history`

- Search by image, session, and date.
- Filter by reasoning method and outcome.
- Thumbnail-based history.
- Session detail inspection.
- Message and tool history.
- Memory influence history.
- Recorded execution replay.
- Available result downloads.
- Confirmed local cleanup.

### Page 09 — Assignment Coverage

**Route:** `/coverage`

Display all 13 requirements, seven reasoning configurations, assessment weights, and six mandatory deliverables.

Each requirement expands to show:

- Academic description.
- Implementation component.
- Responsible agents.
- Relevant frontend view.
- Acceptance test.
- Linked execution evidence.
- Verification status.

Status values:

- Pending.
- Implemented.
- Test passed.
- Demonstrated.
- Verification failed.

A requirement reaches demonstrated status only with genuine supporting evidence.

### Page 10 — Settings

**Route:** `/settings`

Provide:

- NVIDIA connection status and model selection.
- Connection test.
- Default optimization values.
- Execution and retry limits.
- Memory preferences.
- Local storage usage.
- Cleanup controls.
- Motion preferences.
- Interface appearance preferences.

The frontend receives a configured/unconfigured status for credentials. Secret values remain unavailable.

### Responsive behavior

- Large desktop — Full network, inspector, and execution timeline.
- Laptop — Collapsible navigation and adaptable inspector.
- Tablet — Stacked graph and tabbed execution panels.
- Mobile — Single-column controls, accessible agent list, expandable event details, and optional graph view.

---

# Part IX — NVIDIA integration

## 19. Provider architecture

Create a reusable provider abstraction exposing:

- Connection testing.
- Available model verification.
- Structured strategy generation.
- Structured reflection generation.
- Candidate generation.
- Usage reporting.
- Error translation.

Agent-specific prompts will be separate versioned templates.

### 19.1 Model selection procedure

During initial implementation:

1. Verify the configured NVIDIA endpoint.
2. Identify models available through the provided account.
3. Test structured JSON generation.
4. Test strategy validation and response latency.
5. Verify generation parameters and usage reporting.
6. Select one reliable text model for the complete comparative evaluation.
7. Freeze the model identifier and generation settings in the experimental manifest.

The [NVIDIA structured generation documentation](https://docs.nvidia.com/nim/large-language-models/1.15.0/structured-generation.html) describes structured output mechanisms. Hosted model support will be checked separately before enabling those parameters.

### 19.2 Reliability controls

- Validate every response using Pydantic.
- Prefer supported structured JSON output.
- Fall back to explicitly requested JSON with strict parsing.
- Reject unsupported formats and invalid parameters.
- Allow one schema-correction request.
- Use bounded retries for transient provider errors.
- Respect rate-limit retry guidance.
- Preserve provider errors as sanitized events.
- Record token usage when actually returned.
- Exclude private model reasoning from persisted content.

The model receives structured image characteristics, objectives, measurements, and eligible lessons. Original image files remain local.

If NVIDIA is unavailable, genuine NVIDIA-backed runs must show the failure. Deterministic fixtures may support development tests and will always be labeled.

---

# Part X — Experimental evaluation

## 20. Dataset design

Prepare separate datasets for:

- Few-shot examples.
- Memory-building experiments.
- Held-out comparative evaluation.
- Demonstration scenarios.
- Automated test fixtures.

### 20.1 Common held-out cases

| Case | Image type | Objective | Initial constraints |
|---|---|---|---|
| T01 | High-resolution photograph | Maximize quality within size target | 45% original size, SSIM ≥ 0.90 |
| T02 | Screenshot containing text | Minimize size | SSIM ≥ 0.98, preserve resolution |
| T03 | Transparent logo | Minimize size | SSIM ≥ 0.99, preserve transparency |
| T04 | Detailed landscape | Maximize quality within size target | 40% original size, SSIM ≥ 0.92 |
| T05 | Digital illustration | Minimize size | SSIM ≥ 0.95, preserve resolution |

These are proposed benchmark objectives. Use independently sourced development images to check the general difficulty of the protocol before freezing the held-out case manifest.

Do not tune individual methods against held-out outcomes.

Record dataset provenance, license, file hash, original dimensions, original byte count, permitted operations, and objective.

### 20.2 Experiment matrix

| Configuration | Cases | Repetitions | Runs |
|---|---:|---:|---:|
| Input–Output | 5 | 3 | 15 |
| CoT | 5 | 3 | 15 |
| Few-Shot CoT | 5 | 3 | 15 |
| CoT + Self-Consistency | 5 | 3 | 15 |
| Tree of Thought | 5 | 3 | 15 |
| ReAct | 5 | 3 | 15 |
| ReAct + Reflection | 5 | 3 | 15 |
| **Total** | | | **105** |

All 105 comparative runs are planned within the same milestone.

Separate memory and demonstration runs are additional.

### 20.3 Experimental controls

Maintain identical:

- Input images and image hashes.
- User objectives and constraints.
- Available image-processing tools.
- Metric implementations.
- Model identifier.
- Maximum budgets.
- Hardware environment.
- Provider settings wherever compatible.
- Acceptance policy.

Disable episodic memory reads and reusable memory writes during the main comparative experiment.

Retain within-session observations required by each method.

Use a reproducible randomized case and configuration order. Run one measured experimental session at a time to reduce local resource interference.

Store interrupted and failed attempts. Resume incomplete experiments from the experiment ledger without duplicating finished repetitions.

### 20.4 Required metrics

| Metric | Calculation |
|---|---|
| Correctness | Fraction of runs producing a valid candidate satisfying every mandatory constraint |
| Consistency | Average within-case pairwise agreement on success outcome, supported by strategy agreement and numerical variance |
| Execution time | Monotonic elapsed time from execution start to terminal result |
| Reasoning steps | Count of recorded decision stages, candidate proposals, branch decisions, action selections, and explicit reflections |
| Resource usage | Actual LLM calls, tokens where available, tool executions and candidate counts |
| Quality | SSIM and PSNR distributions |
| Compression | Reduction percentage and compression ratio |
| Adaptation | Count of evidence-driven strategy changes |
| Reflection | Count of completed reflection records |
| Reliability | Provider, validation, tool, and execution failures |

Record end-to-end runtime separately from LLM latency and local processing time.

Consistency will include size and SSIM variability so consistently unsuccessful methods cannot be misinterpreted as effective.

### 20.5 Required comparison table

The application and final report will generate this table from actual experimental records.

| Reasoning technique | Correctness | Consistency | Execution time | Reasoning steps |
|---|---:|---:|---:|---:|
| Input–Output | Pending | Pending | Pending | Pending |
| CoT | Pending | Pending | Pending | Pending |
| Few-Shot CoT | Pending | Pending | Pending | Pending |
| CoT + Self-Consistency | Pending | Pending | Pending | Pending |
| Tree of Thought | Pending | Pending | Pending | Pending |
| ReAct | Pending | Pending | Pending | Pending |
| ReAct + Reflection | Pending | Pending | Pending | Pending |

A separate resource table will contain LLM requests, token counts, tools, attempts, generated candidates, explored branches, and reflections.

### 20.6 Interpretation

The final experimental report must answer:

- Did structured decision support improve correctness?
- Did few-shot examples improve results over zero-shot CoT?
- Did independent proposals improve consistency?
- Did branching justify additional processing?
- Did ReAct improve outcomes through observation?
- Did reflection contribute measurable improvements?
- What additional runtime and resource usage accompanied each improvement?
- How did episodic memory influence later decisions?

Negative findings and unsuccessful methods must be retained.

The small dataset will be acknowledged as a limitation. No experimental result is currently available.

---

# Part XI — Repository and engineering organization

## 21. Proposed repository structure

```text
CompressAI/
├── Assignment_3_Agent_Based_Modeling.pdf
├── README.md
├── .env.example
├── .gitignore
│
├── frontend/
│   ├── package.json
│   ├── src/
│   │   ├── app/
│   │   ├── components/
│   │   │   ├── glass/
│   │   │   ├── agents/
│   │   │   ├── charts/
│   │   │   ├── images/
│   │   │   └── common/
│   │   ├── pages/
│   │   ├── features/
│   │   │   ├── studio/
│   │   │   ├── observatory/
│   │   │   ├── reasoning/
│   │   │   ├── memory/
│   │   │   ├── evaluation/
│   │   │   └── coverage/
│   │   ├── services/
│   │   ├── stores/
│   │   ├── hooks/
│   │   ├── types/
│   │   └── styles/
│   └── tests/
│
├── backend/
│   ├── pyproject.toml
│   ├── alembic/
│   ├── app/
│   │   ├── main.py
│   │   ├── config/
│   │   ├── api/
│   │   ├── agents/
│   │   ├── orchestration/
│   │   ├── communication/
│   │   ├── reasoning/
│   │   ├── prompts/
│   │   ├── tools/
│   │   ├── memory/
│   │   ├── events/
│   │   ├── providers/
│   │   ├── database/
│   │   ├── schemas/
│   │   ├── evaluation/
│   │   └── services/
│   └── tests/
│
├── datasets/
│   ├── examples/
│   ├── evaluation/
│   ├── memory/
│   ├── demonstration/
│   └── manifest.json
│
├── experiments/
│   ├── configurations/
│   ├── results/
│   └── analysis/
│
├── documentation/
│   ├── IMPLEMENTATION_PLAN.md
│   ├── ARCHITECTURE.md
│   ├── AGENTS.md
│   ├── API.md
│   ├── DATABASE.md
│   ├── REASONING.md
│   ├── EVALUATION.md
│   ├── TRACEABILITY.md
│   ├── DEMONSTRATION.md
│   ├── CONTRIBUTIONS.md
│   └── reports/
│
├── scripts/
│   ├── setup.ps1
│   ├── start.ps1
│   ├── test.ps1
│   └── evaluate.ps1
│
└── workspace/
```

Runtime files, credentials, generated temporary artifacts, virtual environments, dependency directories, and private uploaded images will be excluded from source control.

The approved planning document will be stored at `documentation/IMPLEMENTATION_PLAN.md` when implementation mode permits filesystem changes.

---

## 22. Three-workstream organization

| Workstream | Responsibility |
|---|---|
| A — Frontend and observability | Soft Ocean Glass, all ten pages, graphs, live event rendering, interaction design |
| B — Backend and intelligence | Agents, orchestration, communication, NVIDIA, reasoning, memory, persistence |
| C — Image processing and verification | Image tools, measurements, datasets, evaluation, testing, evidence and documentation |

These are logical engineering workstreams for one active contributor using Codex.

The official three-member group structure will be preserved in project documentation. Contribution history will reflect actual completed work. No unperformed contribution will be attributed to another member.

### Safe parallel development

After freezing shared schemas:

- UI components can progress alongside image tools.
- Provider verification can occur alongside design-system development.
- Evaluation manifests can be prepared alongside agent implementation.
- Independent frontend and backend tests can run concurrently.
- Documentation can be maintained alongside completed functionality.
- Measured benchmark sessions will run without competing workload that distorts results.

---

# Part XII — Complete implementation roadmap

## 23. Single-milestone dependency graph

```mermaid
flowchart TD
    P1[01 Architecture and contracts]
    P2[02 Soft Ocean Glass foundation]
    P3[03 Image tools and measurements]
    P4[04 Event persistence and live observability]
    P5[05 Five-agent vertical slice]
    P6[06 Seven reasoning configurations]
    P7[07 Memory and adaptation]
    P8[08 Evaluation laboratory and experiments]
    P9[09 Professional refinement]
    P10[10 Complete verification and submission]

    P1 --> P2
    P1 --> P3
    P1 --> P4
    P2 --> P4
    P3 --> P5
    P4 --> P5
    P5 --> P6
    P5 --> P7
    P6 --> P8
    P7 --> P8
    P2 --> P9
    P6 --> P9
    P7 --> P9
    P8 --> P10
    P9 --> P10
```

## 24. Phase-by-phase development plan

Effort estimates represent engineering work, including integration and verification. They are planning estimates, not guaranteed completion times.

| Phase | Dependency | Estimated effort | Completion gate |
|---|---|---:|---|
| 01. Architecture | Plan approval | 3–5 hours | Contracts, configuration, schema and test matrix established |
| 02. UI foundation | 01 | 6–9 hours | Complete navigation, reusable glass components and responsive layouts |
| 03. Image foundation | 01 | 5–8 hours | Real compression and measurement tests pass |
| 04. Observability | 01, 02 | 6–9 hours | Persisted events render live and replay correctly |
| 05. Multi-agent foundation | 03, 04 | 7–10 hours | Genuine NVIDIA-backed end-to-end optimization |
| 06. Reasoning methods | 05 | 12–18 hours | Seven distinct methods implemented, visible and tested |
| 07. Memory and adaptation | 05 | 6–9 hours | Both memory mechanisms demonstrate influence |
| 08. Evaluation | 06, 07 | 6–10 hours | Controlled experiment system and actual comparative results |
| 09. UI refinement | 02, 06, 07 | 5–8 hours | All ten pages meet visual and interaction acceptance |
| 10. Verification | 08, 09 | 8–12 hours | Tests, evidence, reports and demonstrations complete |
| **Total** | | **64–98 hours** | **Single complete product** |

External inference waiting time may increase elapsed completion time.

### Phase 01 — Assignment analysis and architecture

- Preserve the original assignment PDF.
- Save the approved plan.
- Establish project configuration and dependency locks.
- Define agent, tool, event, session and evaluation contracts.
- Establish SQLite migrations.
- Prepare requirement coverage records.
- Verify NVIDIA access and image codec support early.

**Risk:** Provider or environment incompatibility.

**Mitigation:** Perform capability checks before designing around unavailable model features.

### Phase 02 — Professional UI foundation

- Implement Soft Ocean Glass design tokens.
- Create navigation and all ten routes.
- Build reusable panels, agent nodes, inspectors, timelines, controls and data tables.
- Establish desktop, laptop and smaller-screen behavior.
- Verify palette contrast.
- Use isolated, clearly marked development fixtures.

**Risk:** Visual refinement consuming integration time.

**Mitigation:** Reuse the same accessible components across every page.

### Phase 03 — Image-processing foundation

- Implement validated uploads.
- Build deterministic metadata and complexity analysis.
- Implement JPEG, PNG and WebP encoding.
- Implement SSIM, PSNR and alpha verification.
- Establish candidate ranking.
- Verify download integrity.

**Risk:** Incorrect quality comparisons across image representations.

**Mitigation:** Test transparent, resized, identical, corrupted and orientation-dependent images independently.

### Phase 04 — Real-time observability

- Implement persistent event schema.
- Add WebSocket delivery.
- Build session reducer.
- Connect conversation, graph, tools, timeline and inspectors.
- Implement reconnection and replay.

**Risk:** UI diverges from actual execution.

**Mitigation:** Use the persisted event stream as the common source for live and historical behavior.

### Phase 05 — Multi-agent foundation

- Implement the five independent agent classes.
- Add direct messaging and revision-controlled shared state.
- Connect the NVIDIA provider.
- Integrate tool registration.
- Complete a genuine end-to-end optimization.

**Risk:** The orchestrator absorbs all decision responsibilities.

**Mitigation:** Test each agent's independent decision contract and inspect resulting communication.

### Phase 06 — Reasoning configurations

Implement in this order:

1. Input–Output.
2. CoT.
3. Few-Shot CoT.
4. CoT + Self-Consistency.
5. Tree of Thought.
6. ReAct.
7. ReAct + Reflection.

For each method, complete its backend policy, corresponding visualization, tests, and genuine execution evidence before considering it finished.

**Risk:** Several configurations accidentally share the same decision algorithm.

**Mitigation:** Configuration-specific tests assert required and forbidden execution stages.

### Phase 07 — Memory and adaptation

- Implement short-term failure avoidance.
- Implement structured episodic retrieval.
- Establish eligibility and write policies.
- Connect the Memory Explorer.
- Record actual influence on revised decisions.
- Execute paired memory experiments.

**Risk:** Stored experiences do not change behavior.

**Mitigation:** Require evidence linking a retrieved lesson to an applied strategy change.

### Phase 08 — Evaluation Laboratory

- Verify licensed or original dataset provenance.
- Freeze common test cases and experimental settings.
- Implement queued, resumable execution.
- Run preliminary integration checks.
- Execute the planned 105 comparative runs.
- Generate tables, charts, and resource analysis.
- Document actual findings.

**Risk:** API quota or latency prevents experiment completion.

**Mitigation:** Estimate available capacity from preliminary requests, begin benchmarking immediately when dependencies pass, and persist every completed run.

### Phase 09 — Professional refinement

- Inspect all ten pages visually.
- Refine glass appearance and responsive behavior.
- Optimize agent-network rendering.
- Improve image comparison and data inspection.
- Verify reduced motion, keyboard access, and contrast.
- Complete empty, loading, failure, and reconnecting states.

**Risk:** Blur and animation reduce performance or readability.

**Mitigation:** Limit expensive glass layers and use motion and transparency fallbacks.

### Phase 10 — Verification and final demonstration

- Execute the complete acceptance suite.
- Verify every assignment requirement and reasoning configuration.
- Capture actual screenshots and execution evidence.
- Prepare the technical report and diagrams.
- Validate source installation from a clean environment.
- Rehearse the live demonstration.
- Record known limitations and resolve critical defects.

**Risk:** A working component lacks demonstration evidence.

**Mitigation:** Block final completion until every mandatory coverage record has linked verification evidence.

---

## 25. Deadline execution strategy

| Date | Planned focus |
|---|---|
| 14 December | Approval, environment, architecture, NVIDIA preflight, design system, image foundation |
| 15 December | Persistent events, live Observatory, agents, first fully integrated optimization |
| 16 December | Complete seven reasoning workflows, reflection, memory and adaptation |
| 17 December | Evaluation runs, complete ten-page integration, visual refinement and documentation |
| 18 December | Remaining verification, final reports, clean installation check and demonstration rehearsal before submission |

**Schedule assessment:** This is an aggressive, high-risk deadline for one active contributor. The full 64–98-hour engineering estimate approaches or exceeds the available practical working time. Codex-assisted parallel work can reduce elapsed time, but provider availability, experiment duration, and integration defects remain significant risks.

The scope remains unchanged. Any genuine blocker will be reported explicitly.

---

# Part XIII — Testing and assignment traceability

## 26. Testing strategy

### 26.1 Unit tests

| Area | Required scenarios |
|---|---|
| Image validation | Valid, corrupted, mismatched, oversized and unsupported input |
| Encoders | Each supported output format and valid parameter boundary |
| Quality | Identical images, degraded images, resizing and alpha loss |
| Constraints | Size failures, SSIM failures, format and resolution violations |
| Ranking | Valid candidate priority and deterministic ties |
| Communication | Invalid payloads, correlation and delivery status |
| Shared state | Revision conflict and session isolation |
| Memory | Similarity scoring, eligibility and duplicate prevention |
| Termination | Budget exhaustion, cancellation and stagnation |
| Reasoning | Required and forbidden stages for every configuration |

### 26.2 Integration tests

- Agent-to-agent message affects the next operation.
- Shared-state changes become available to another agent.
- Compression produces an actual decodable file.
- Quality measurements reference the actual candidate.
- Reflection triggers a measurable revision.
- Short-term memory prevents repeated unsuccessful strategies.
- Episodic memory persists across backend restarts.
- Invalid NVIDIA responses are rejected.
- WebSocket reconnection restores missed events.
- Historical replay reconstructs the final execution state.
- Evaluation runs remain isolated.

### 26.3 Frontend tests

- All ten routes and navigation.
- Image upload and invalid-input feedback.
- Reasoning configuration selection.
- Agent graph and conversation event synchronization.
- Agent inspector and tool execution visibility.
- Shared-state differences.
- Iteration comparison.
- Memory influence.
- Download availability.
- Experiment comparison tables.
- Empty and disconnected states.
- Responsive layouts.
- Keyboard navigation and reduced motion.

### 26.4 End-to-end tests

1. Upload → configure → run → inspect → download.
2. Failed strategy → reflection → adaptation → improvement.
3. Session history → replay → inspect earlier iteration.
4. Memory-building session → subsequent retrieval → applied lesson.
5. Infeasible target → bounded termination → honest warning.
6. Start evaluation → inspect results → export comparison.
7. Cancel an active operation → verify safe final state.
8. Disconnect frontend → reconnect → verify complete event order.

Mocked responses will support reproducible automated tests. Genuine NVIDIA-backed execution is required for demonstration and experimental results.

---

## 27. Complete assignment traceability matrix

Agent abbreviations:

- **A** — Analysis
- **C** — Compression
- **Q** — Quality
- **O** — Optimization
- **R** — Reflection

| ID | Assignment requirement | Backend implementation | Agents | Frontend visualization | Acceptance test | Demonstration evidence |
|---|---|---|---|---|---|---|
| ABM-01 | Agent communication | Typed inbox messaging and shared-state revisions | All | Network, conversation, State Inspector | A received message and shared-state update influence subsequent work | Correlated messages and revision history |
| ABM-02 | Observation | Metadata analysis and measured image results | A, C, Q | Observation cards and tool inspector | Measurements match independently decoded files | Actual image profile and quality report |
| ABM-03 | Adaptation | Evidence-triggered strategy revision | O, Q, R | Previous and revised strategy comparison | Measured failure changes parameters | Before-and-after execution records |
| ABM-04 | Reasoning and loops | Iterative policies, limits and terminal conditions | O, C, Q, R | Iteration timeline and budget display | Every loop terminates under success, failure and exhaustion | Complete execution timeline |
| ABM-05 | Input–Output | One direct strategy request and one execution | A, O, C, Q | Direct reasoning pipeline | No reflection, branching or corrective loop occurs | Baseline session |
| ABM-06 | CoT | Structured decision-stage summaries | A, O | Decision-stage cards | Required stages appear before execution | Structured planning artifact |
| ABM-07 | Few-Shot | Relevant measured examples in prompts | A, O | Example selection and paired comparison | Examples are used and held-out leakage is absent | Example references and zero-shot results |
| ABM-08 | Self-Consistency | Independent requests and documented aggregation | O, Q | Proposal columns and agreement matrix | Independent responses produce auditable aggregation | Request IDs and selected proposal |
| ABM-09 | Tree of Thought | Bounded branches, evaluation, pruning and selection | O, C, Q | Interactive decision tree | Multiple genuine paths are measured and justified | Branch records and pruning evidence |
| ABM-10 | ReAct | Reason–Act–Observe loop | O, C, Q | Repeated cycle visualization | Later actions consume earlier measurements | Tool calls and resulting observations |
| ABM-11 | Memory | Session memory and persistent episodic retrieval | A, O, R | Memory Explorer and influence comparison | Both memory mechanisms alter later decisions | Failure avoidance and paired memory experiment |
| ABM-12 | Reflection | Independent criticism and corrective recommendation | R, O, Q, C | Reflection and improvement panel | Initially unsuccessful decision measurably improves | Failed candidate, diagnosis and revised result |
| ABM-13 | Comparative evaluation | Controlled experiment runner and aggregation | Applicable agents per policy | Evaluation Laboratory | Seven methods evaluated on at least five identical cases with all required metrics | Actual exported comparison and analysis |

### 27.1 Additional academic obligations

| Obligation | Verification |
|---|---|
| Minimum three agents | Five independently inspectable agent components |
| Group assignment | Three official member records with accurate contributions |
| Practical end-to-end execution | Live image upload through downloadable output |
| Distinguish self-consistency, reflection and adaptation | Separate reasoning screens and measured examples |
| Common test conditions | Frozen experimental manifest |
| Repeated stochastic evaluation | Three planned repetitions per method and case |
| Original and explainable work | Source documentation, architecture and walkthrough |
| Executable source | Clean setup and startup verification |
| Architecture diagram | Final system and communication diagrams |
| Brief technical report | Design, methodology, findings and limitations |
| Screenshots or execution logs | Evidence captured from actual sessions |
| Comparison and interpretation | Generated tables and written findings |
| Live demonstration | Rehearsed scenarios linked to coverage dashboard |

---

# Part XIV — Demonstration and delivery

## 28. Mandatory demonstration scenarios

| Scenario | Demonstration | Required observable evidence |
|---|---|---|
| A | Successful basic optimization | All mandatory constraints satisfied |
| B | Failed strategy and improvement | Original failure, critique, revised strategy and measured improvement |
| C | Short-term memory | Previously failed parameters are avoided |
| D | Episodic memory | Previous session influences a subsequent strategy |
| E | Self-Consistency | Independent proposals and aggregation |
| F | Tree of Thought | Genuine alternatives, rejection reasons and selected branch |
| G | ReAct | Multiple real Reason–Act–Observe cycles |
| H | ReAct + Reflection | Explicit criticism followed by corrective action |
| I | Infeasible constraints | Honest unmet objective and bounded termination |
| J | Comparative evaluation | Seven methods, common cases and measured resource usage |

Demonstration inputs will be selected using actual pre-tested executions. No scenario will be claimed successful until its evidence exists.

### Recommended live demonstration sequence

| Time | Activity |
|---|---|
| 0–2 minutes | Problem, architecture and five agent responsibilities |
| 2–5 minutes | Upload image and configure optimization |
| 5–9 minutes | Live agent communication, tool calls and shared state |
| 9–12 minutes | Failed strategy, reflection and improvement |
| 12–15 minutes | Short-term and episodic memory influence |
| 15–18 minutes | Reasoning workflows and branch exploration |
| 18–21 minutes | Comparative results and resource analysis |
| 21–23 minutes | Assignment coverage, limitations and source explanation |

Recorded sessions will provide genuine supporting evidence if an external provider becomes temporarily unavailable.

---

## 29. Risk register

| Risk | Severity | Mitigation |
|---|---|---|
| NVIDIA key or model unavailable | Critical | Verify account access immediately after approval |
| API rate limits during 105 runs | Critical | Estimate throughput, queue requests, persist progress and resume |
| Single-contributor deadline | Critical | Contract-first workstreams, reusable components and safe parallel tasks |
| Invalid model responses | High | Typed schemas, correction limits and explicit failure |
| Agents reduced to decorative roles | High | Independent decisions, agent tests and message influence |
| Reasoning configurations behave identically | High | Policy-specific execution assertions |
| Reflection fails to produce improvement | High | Pre-test actual demonstration cases and preserve measured evidence |
| Memory retrieval has no influence | High | Applied-lesson records and controlled paired experiment |
| Unfair experiment conditions | High | Frozen dataset, prompt versions, isolated memory and equal limits |
| Transparent image corruption | High | Alpha verification and compatible format enforcement |
| Misleading quality metrics | High | Standardized comparison methodology and resolution reporting |
| Missing WebSocket events | High | Persistent sequencing and reconciliation |
| Glass interface becomes difficult to read | Medium | Contrast testing and controlled opacity |
| Excessive image-processing memory | Medium | Pixel limits, bounded worker execution and cleanup |
| Incomplete academic evidence | High | Requirement-linked coverage dashboard and final verification gates |

---

## 30. Documentation and final deliverables

### Mandatory submission package

1. Complete executable CompressAI source code.
2. System architecture and agent communication diagrams.
3. Brief professional technical report.
4. Actual screenshots and execution logs.
5. Experimental comparison tables and interpretation.
6. Live demonstration guide and functioning application.

### Additional project documentation

- Approved implementation plan.
- README and Windows setup instructions.
- Environment configuration guide.
- Agent roles and responsibility definitions.
- Communication protocol.
- Shared-state documentation.
- API reference.
- Database schema and ER diagram.
- Seven reasoning workflow descriptions.
- Memory architecture.
- Dataset provenance.
- Evaluation methodology.
- Test results.
- Assignment traceability matrix.
- Demonstration scenarios.
- Actual contribution register.
- Known limitations.

### Technical report structure

1. Abstract.
2. Problem statement.
3. Objectives and assignment requirements.
4. System architecture.
5. Multi-agent design.
6. Communication and observation.
7. Reasoning techniques.
8. Image compression methodology.
9. Memory, adaptation and reflection.
10. Experimental setup.
11. Actual results and comparison.
12. Discussion of computational cost.
13. Limitations.
14. Conclusion.
15. References and evidence.

---

## 31. Final definition of done

The single implementation milestone is complete only when all of the following are verified.

### Application

- [ ] All ten pages are functional.
- [ ] Soft Ocean Glass is applied consistently throughout.
- [ ] Supported images can be uploaded, processed, and downloaded.
- [ ] Correctly labeled success, failure, cancellation, and unmet-objective states exist.
- [ ] Historical sessions can be reopened and replayed.

### Intelligence

- [ ] Five agents have independent responsibilities.
- [ ] Two communication mechanisms influence decisions.
- [ ] Actual observations update agent and shared state.
- [ ] Seven reasoning configurations execute distinct workflows.
- [ ] Iterative loops have enforced termination.
- [ ] Reflection measurably improves at least one unsuccessful decision.
- [ ] Short-term memory affects later actions.
- [ ] Episodic experience influences a subsequent session.

### Observability

- [ ] Agent activities are visible in real time.
- [ ] Every important tool call exposes its inputs and results.
- [ ] Communication and shared-state access are visually distinguishable.
- [ ] Reasoning-specific visualizations function.
- [ ] Memory creation, retrieval and influence are inspectable.
- [ ] Recorded replays reproduce actual execution evidence.

### Evaluation

- [ ] Five common held-out cases are documented.
- [ ] All seven configurations are experimentally compared.
- [ ] The planned 105 comparative runs have recorded outcomes.
- [ ] Required metrics and resource usage are available.
- [ ] Memory influence is evaluated separately.
- [ ] Results include honest discussion of failures and trade-offs.

### Submission

- [ ] All 13 requirements have verified evidence.
- [ ] All ten demonstration scenarios are available.
- [ ] Automated and genuine integration tests have been completed.
- [ ] Clean setup and startup are verified.
- [ ] Technical report, diagrams, tables and supporting evidence are complete.
- [ ] No fabricated execution activity, screenshots, model responses, or experimental findings appear in the submission.
- [ ] Credentials and private runtime data are excluded from distributed source.

---

## 32. Approval and implementation boundary

This plan commits to the **complete CompressAI product in one development milestone**, with dependency-aware internal phases and three logical engineering workstreams.

The principal outstanding technical dependencies are NVIDIA account access, supported model capabilities, experimental request capacity, Python environment setup, and the compressed submission schedule.

The current turn is planning-only. No application code has been written, no project files have been modified, and no experiments have been represented as completed. The Markdown plan will be saved into the project repository as the first implementation step after approval.

**The governing product principle is that every meaningful intelligent action must be observable, explainable, verifiable, and connected to actual execution.**

