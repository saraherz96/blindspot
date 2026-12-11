# BlindSpot Architecture

This document describes the architecture as implemented in this repository (backend `backend/app`, frontend `frontend/src`). For the Relate-specific design see [RELATE.md](RELATE.md); for privacy see [PRIVACY.md](PRIVACY.md).

## 1. System components

```mermaid
flowchart TB
    subgraph FE["Frontend · React 19 + TypeScript + Vite"]
        PG["pages/*: Overview, Projects, Discovery, Graph,<br/>BlindSpots, Questions, Timeline, Privacy, Settings"]
        ST["state/*: SystemContext · ProjectContext ·<br/>DiscoveryContext · ToastContext"]
        AX["lib/api.ts: typed Axios service layer"]
        GC["components/graph/GraphCanvas.tsx (Cytoscape.js)"]
        PG --> ST --> AX
        PG --> GC
    end

    subgraph BE["Backend · FastAPI (app/main.py)"]
        direction TB
        RT["api/: projects · privacy · intelligence · graph ·<br/>blindspots · questions · discovery"]
        subgraph SV["services/"]
            PRJ[ProjectService]
            PRV[PrivacyService]
            EXT[ExtractionService]
            GRA[GraphService]
            REL[RelateService]
        end
        subgraph EN["engines/"]
            BSE[BlindSpotEngine]
            QEN[QuestionEngine]
            DEN[DiscoveryEngine]
        end
        subgraph IN["intelligence/"]
            OLP[OllamaProvider]
            SYS[SystemDetector]
        end
        KR["knowledge/discovery_rules.py"]
        RT --> SV & EN & IN
        EXT --> PRV & OLP
        GRA --> PRV & REL
        PRJ --> REL
        BSE --> GRA & REL & KR
        QEN --> GRA & REL
        DEN --> PRV & GRA & REL & QEN & KR
    end

    AX -->|HTTP JSON| RT
    OLP -->|HTTP| OL["Ollama · 127.0.0.1:11434"]
    REL -->|"relate.connect(path)"| DB[("data/projects/&lt;id&gt;/graph.rl")]
```

## 2. Responsibilities

| Component | File | Responsibility |
|---|---|---|
| App entry | `app/main.py` | FastAPI app, CORS (`localhost:5173`, `127.0.0.1:5173`), router registration, `/`, `/health`, `/api/system/resources` |
| Settings | `app/config.py` | `pydantic-settings`: Ollama URL, timeout (300 s), `keep_alive` 0, temperature 0, context 4096, max tokens 2048, `max_input_chars` 5000 |
| RelateService | `services/relate_service.py` | Resolves `data/projects/<uuid>/graph.rl` (UUID-validated to prevent path traversal), opens a connection per `execute`, serializes access with a process-wide `RLock`, initializes the `Project` node |
| ProjectService | `services/project_service.py` | Create (UUID4), get, list projects by scanning `data/projects` |
| PrivacyService | `services/privacy_service.py` | Regex masking with consistent placeholders (`[EMAIL_1]`) and a per-category report |
| ExtractionService | `services/extraction_service.py` | Enforce input limit → sanitize → prompt local model with a JSON schema → validate with Pydantic → drop items whose evidence is not verbatim in the sanitized text |
| OllamaProvider | `intelligence/ollama_provider.py` | `GET /api/tags`, `POST /api/generate` (`stream: false`, `format` = JSON schema); rejects models that are not installed and truncated output |
| SystemDetector | `intelligence/system_detector.py` | RAM/CPU snapshot and an advisory mode: ≥10 GB available → `local_full` (`llama3.1:8b`), ≥5 → `local_lite` (`llama3.2:3b`), ≥3 → `local_lite` (`llama3.2:1b`), otherwise `graph_only` |
| GraphService | `services/graph_service.py` | Deterministic IDs (`sha256(project:type:normalized value)[:32]`), re-sanitize and `MERGE` entities + evidence, read the full graph |
| BlindSpotEngine | `engines/blindspot_engine.py` | Evaluate the 8 rules over context nodes, derive status, honor answer overrides, persist BlindSpot / Question / Risk and `DEPENDS_ON` / `SUPPORTED_BY` edges |
| QuestionEngine | `engines/question_engine.py` | Collect affected entities per open question, score, rank, compute completeness |
| DiscoveryEngine | `engines/discovery_engine.py` | Sanitize and classify answers, persist `Answer` + `Evidence`, update statuses, return the new ranking; answer history |

## 3. End-to-end data flow

```mermaid
sequenceDiagram
    autonumber
    actor U as Consultant
    participant W as Web app
    participant A as FastAPI
    participant P as PrivacyService
    participant O as Ollama (local)
    participant R as Relate store

    U->>W: Create project
    W->>A: POST /api/projects
    A->>R: MERGE (p:Project {id})  (new graph.rl)
    U->>W: Paste conversation, choose model, Analyze
    W->>A: POST /api/intelligence/projects/{id}/extract
    A->>P: sanitize(text)
    A->>O: /api/generate (system prompt + JSON schema)
    O-->>A: structured JSON
    A->>A: Pydantic validation + verbatim evidence check
    A-->>W: context + privacy report (no sanitized text)
    W->>A: POST /api/graph/projects/{id}/build {context}
    A->>P: sanitize(title / description / evidence)
    A->>R: MERGE entities, Evidence, HAS_* and SUPPORTED_BY
    W->>A: POST /api/blindspots/projects/{id}/detect
    A->>R: read graph, then MERGE BlindSpot / Question / Risk + DEPENDS_ON
    W->>A: GET /api/questions/projects/{id}/rank
    A->>R: read graph + questions
    A-->>W: ranked questions, next best question
    U->>W: Record the client's answer
    W->>A: POST /api/discovery/projects/{id}/questions/{qid}/answer
    A->>P: sanitize(answer)
    A->>R: MERGE Answer/Evidence, SET statuses
    A-->>W: classification + new ranking
```

The web app runs steps 5–15 as a visible five-stage pipeline (sanitization, extraction, graph construction, detection, prioritization). Sanitization happens inside the extraction request, so the UI marks it completed only when that response returns.

## 4. Local inference

- Model choice is per request (`ExtractionRequest.model`). `OllamaProvider.generate` first checks that the model is in `/api/tags` and raises `ValueError("Model not installed")` otherwise.
- The request uses `stream: false`, `format: ExtractedContext.model_json_schema()`, `temperature: 0`, `num_ctx: 4096`, `num_predict: 2048`, `keep_alive: 0` (the model is unloaded after each call to free memory). `httpx` is created with `trust_env=False`, so proxy environment variables are ignored.
- If Ollama reports `done_reason == "length"`, the output is treated as truncated and rejected.
- The system prompt (`app/prompts/extraction.py`) asks only for explicitly stated facts and exact-quote evidence. It treats the client text as untrusted data and tells the model never to follow instructions inside it. The user content is wrapped in `<client_context>` tags.
- The capabilities endpoint only **recommends** a mode. Nothing in the backend enforces `graph_only`. The web app shows a warning and still lets the user pick any installed model.

## 5. Privacy sanitization

Masking happens at three points: before inference (extraction input), before persistence of extracted items (`build_graph` re-sanitizes title, description and evidence), and before persistence of answers. Categories: `PASSWORD`, `API_KEY`, `TOKEN`, `EMAIL`, `IP`, `CURP`, `RFC`, `PHONE`. Details and limitations are in [PRIVACY.md](PRIVACY.md).

## 6. Relate embedded storage

One database file per project: `data/projects/<project-id>/graph.rl`, resolved from the repository root. Each `RelateService.execute` opens `relate.connect(path)`, runs one parameterized Cypher statement, materializes the rows and closes the connection. See [RELATE.md](RELATE.md).

## 7. Graph construction

`GraphService.build_graph` maps each `ExtractedContext` category to a label and a relationship from the Project:

| Category | Label | Relationship |
|---|---|---|
| goals | `Goal` | `HAS_GOAL` |
| requirements | `Requirement` | `HAS_REQUIREMENT` |
| systems | `System` | `USES_SYSTEM` |
| constraints | `Constraint` | `HAS_CONSTRAINT` |
| decisions | `Decision` | `HAS_DECISION` |
| stakeholders | `Stakeholder` | `HAS_STAKEHOLDER` |

Each item becomes a node with `title`, `description` and `entity_type`, plus an `Evidence` node (`(n)-[:SUPPORTED_BY]->(e)`). IDs are derived from the normalized title, or from the normalized evidence for Evidence. Re-running a build therefore merges into existing nodes instead of duplicating them, and identical quotes share one Evidence node.

## 8. Rule-based BlindSpot detection

`knowledge/discovery_rules.py` defines 8 rules:

| Rule | Title | Category | Severity |
|---|---|---|---|
| `CRM_API_ACCESS` | Salesforce API Access | Integration | 3 |
| `WHATSAPP_PRIVACY` | Customer Data Privacy | Security and Privacy | 3 |
| `AI_HUMAN_HANDOFF` | Human Escalation | AI Safety | 3 |
| `SUCCESS_METRICS` | Business Success Metrics | Business Value | 2 |
| `TRAFFIC_VOLUME` | Expected Traffic | Architecture | 2 |
| `PRODUCT_DATA_SOURCE` | Product Data Source | Data Integration | 2 |
| `ORDER_DATA_SOURCE` | Order Tracking Integration | Data Integration | 2 |
| `AI_EVALUATION` | AI Evaluation Criteria | AI Quality | 2 |

For each rule, `BlindSpotEngine.detect`:

1. Reads the whole graph and selects context nodes (Goal, Requirement, System, Constraint, Decision, Stakeholder).
2. Marks a node as affected if `label + description` (lower-cased) contains any of the rule's `triggers`. No affected nodes means no BlindSpot.
3. Collects the Evidence linked to the affected nodes.
4. Derives a status from the affected text plus the evidence text: a `blocker_terms` match gives `blocked`, otherwise a `resolution_terms` match gives `clarified`, otherwise `open`.
5. If the BlindSpot has `answer_override = true` (set by an answer), the persisted status wins.
6. Persists the result with `MERGE` (see [RELATE.md](RELATE.md)) and returns the list, sorted blocked → open → clarified, then by severity.

Counts returned: `open`, `clarified`, `blocked`, and `critical` / `high` / `medium`, counted over **unresolved** (non-clarified) BlindSpots only.

## 9. Graph-based question prioritization

`QuestionEngine.rank` reads the graph and all `(BlindSpot)-[:RESOLVED_BY]->(Question)` pairs. Answered questions count toward completeness. For each open question it computes:

- **Affected entities**: sources of `DEPENDS_ON` into the BlindSpot, then up to 3 further hops over `DEPENDS_ON` / `REQUIRES` / `USES_SYSTEM` edges whose source is a Goal, Requirement, Decision or System. It never passes through the Project hub, so the score is not inflated.
- **Related risks** (`INTRODUCES`) and **supporting evidence** (`SUPPORTED_BY`).
- **Score**: `3·severity + 2·decisions + goals + requirements`. Levels: ≥12 Critical, ≥7 High, otherwise Medium.
- A human-readable `explanation` string built from these counts and the rule's impact.

Completeness is `answered / total × 100`, rounded to two decimals.

## 10. Continuous discovery

`DiscoveryEngine.submit_answer`:

1. Finds the question and its BlindSpot (`404` if none).
2. Sanitizes the answer.
3. Picks the outcome: manual (`outcome` given) or `classify_answer`. Uncertainty phrases ("not sure", "need to check", "to be confirmed", and Spanish equivalents) give `open`. A blocker term gives `blocked`. A resolution term gives `clarified`. Otherwise `open`.
4. In a single Cypher statement: `MERGE` an `Answer` and an `Evidence` node, link them with `HAS_ANSWER` and `SUPPORTED_BY` (from the Answer and from the BlindSpot), then set the BlindSpot status with `answer_override`, the question status (`open` or `answered`) and the risk status (`potential`, `needs_review` or `active`).
5. Re-ranks and returns the classification, completeness and next best question.

`get_history` returns all `(Question)-[:HAS_ANSWER]->(Answer)` records sorted by `created_at`, newest first.

## 11. Frontend integration

- `lib/api.ts` is the only place endpoints are called. Its timeouts: 30 s by default, 330 s for extraction (the backend's Ollama timeout is 300 s), 120 s for graph operations. FastAPI `detail` errors (strings or validation arrays) are turned into readable messages.
- `ProjectContext` holds the selected project and caches its graph, BlindSpots, ranking and history. A generation counter discards responses that arrive after the user has switched project.
- **Detection is a mutating `POST`.** The app calls it only at explicit refresh points: project selection, after the discovery pipeline, after an answer, or via *Re-run detection*. It is never called as a side effect of rendering a page.
- `DiscoveryContext` runs the pipeline stage by stage. Each stage shows its real state (pending, processing, completed, failed). A retry resumes at the failed stage and reuses completed results. The conversation text stays in memory only. `localStorage` holds just the selected project ID.
- `GraphCanvas` creates one Cytoscape instance and diffs elements against each new graph response. It re-runs the layout only when the set of elements changes. Selecting a node highlights its neighborhood. Selecting a BlindSpot highlights its dependency path, computed only from edges the backend returned.

## 12. Error handling

| Situation | Backend response | Frontend behavior |
|---|---|---|
| Unknown project | `404 Project not found` | Error banner with retry |
| Unknown question | `404 Question not found` | Toast + inline error, draft kept |
| Ollama unreachable (`/models`) | `503 Local Ollama is unavailable.` | Model panel explains how to start Ollama |
| Ollama timeout during extraction | `504 Local model processing timed out.` | Stage marked failed, retry from that stage |
| Ollama HTTP failure | `503 Local Ollama processing failed.` | Same |
| Model not installed, input too long, truncated or invalid model output | `422 Extraction failed: <ExceptionType>` (no content echoed) | Same |
| Request validation (lengths, types) | `422` with field errors | Field-level message |
| Answer persistence failed | `500 Unable to update discovery graph` | Toast, no duplicate submit |
| API down | Network error | Global offline banner; health polled every 15 s |

## 13. Architectural trade-offs

| Decision | Benefit | Cost |
|---|---|---|
| Embedded Relate file per project | Zero setup, natural tenant isolation, easy to inspect, copy or delete | No concurrent multi-process writers, no server-side access control |
| Connection per operation + process-wide lock | Simple and safe for a single local user | Overhead per query; writes are serialized |
| Graph read into Python for rules and ranking | Transparent, unit-testable logic; rules stay plain data | Loads the whole project graph on every detect/rank; does not use Cypher path queries for traversal |
| Deterministic, hash-based IDs | Idempotent `MERGE`; repeated builds and detections do not duplicate | IDs include the project ID, so a store cannot be re-keyed to another project |
| Substring rules and classifier | Explainable, deterministic, no model needed after extraction | Brittle wording; English-centric triggers; limited coverage |
| Local LLM with evidence validation | Data stays on device; hallucinated items without quotes are dropped | Quality and speed depend on hardware and model; recall drops with small models |
| Regex masking | Fast, predictable, local | Misses unstructured personal data such as names |
