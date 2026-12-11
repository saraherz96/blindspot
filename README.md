<p align="center">
  <img src="assets/blindspot-banner.svg" alt="BlindSpot — Private Discovery Intelligence. Discover what you don't know. Protect what you already know." width="100%">
</p>

<p align="center">
  <img src="assets/badges/python.svg" alt="Python 3.12">
  <img src="assets/badges/fastapi.svg" alt="FastAPI">
  <img src="assets/badges/relate.svg" alt="Relate embedded graph">
  <img src="assets/badges/ollama.svg" alt="Ollama local inference">
  <img src="assets/badges/react.svg" alt="React 19 and TypeScript">
  <img src="assets/badges/cytoscape.svg" alt="Cytoscape.js">
  <img src="assets/badges/tests.svg" alt="31 backend tests passed">
  <img src="assets/badges/cloud.svg" alt="No cloud AI">
</p>

> **The most expensive requirement is often the one nobody thought to ask about.**

**BlindSpot** is a local-first discovery intelligence platform for AI consultants, cloud architects, solution engineers and presales teams. It turns client conversations into a **persistent, connected knowledge graph**, detects **missing requirements and architectural risks**, and recommends the **next best discovery question**, with an explanation you can trace back to the graph.

Inference runs on your machine through **Ollama**. Every engagement is stored in its own embedded **Relate** graph database file. No cloud AI service is called.

Built for the **Relate by Neo4j hackathon** by **Sara Maza Hernández**.

---

## Contents

- [Elevator pitch](#elevator-pitch)
- [The problem](#the-problem)
- [The solution](#the-solution)
- [Key features](#key-features)
- [Who it is for](#who-it-is-for)
- [Why Relate is essential](#why-relate-is-essential)
- [Architecture](#architecture)
- [Knowledge graph model](#knowledge-graph-model)
- [How questions are prioritized](#how-questions-are-prioritized)
- [Continuous discovery](#continuous-discovery)
- [Local-first privacy](#local-first-privacy)
- [Technology stack](#technology-stack)
- [Repository structure](#repository-structure)
- [Getting started](#getting-started)
- [Demo: NovaRetail](#demo-novaretail)
- [Inspecting the persistent graph](#inspecting-the-persistent-graph)
- [API reference](#api-reference)
- [Testing](#testing)
- [Screenshots](#screenshots)
- [Known limitations](#known-limitations)
- [Roadmap](#roadmap)
- [Hackathon and author](#hackathon-and-author)

Deeper documentation: [Architecture](docs/ARCHITECTURE.md) · [Relate integration](docs/RELATE.md) · [Privacy](docs/PRIVACY.md) · [Demo guide](docs/DEMO.md) · [Submission](docs/HACKATHON_SUBMISSION.md)

---

## Elevator pitch

Discovery calls produce notes, not structure. A sentence like *"we need to integrate Salesforce"* hides questions that decide whether a project is feasible: *Does the Salesforce plan include API access? How will customer consent be collected on WhatsApp? When must the AI agent hand off to a human?*

BlindSpot extracts goals, requirements, systems, constraints, decisions and stakeholders from a conversation using a **local LLM**. It connects them, with their verbatim evidence, in a **Relate graph** and runs **discovery rules over that connected context**. It then ranks the open questions by how much of the project each one touches. When the client answers, the graph updates. A missing answer becomes either *clarified* or a **confirmed blocker**, and the priorities are recalculated.

## The problem

- Requirements gaps surface late, after estimates, architecture and commitments are made.
- Discovery knowledge lives in scattered notes. Nothing links *"we chose WhatsApp"* to the privacy question it raises, or *"integrate Salesforce"* to the API-access risk it depends on.
- Consultants handle confidential client material and often cannot paste it into cloud AI tools.
- Checklists are flat. They do not say **which** open question matters most **for this project**.

## The solution

| Step | What BlindSpot does | Where it happens |
|---|---|---|
| 1. Sanitize | Masks emails, phones, IPs, tokens, API keys, passwords and Mexican CURP/RFC identifiers with regex placeholders | Backend (Python) |
| 2. Extract | A local Ollama model returns structured JSON. Items whose evidence is not a verbatim quote of the sanitized text are discarded | Ollama + backend |
| 3. Connect | Entities and evidence are merged into the project's Relate graph | Relate (Cypher `MERGE`) |
| 4. Detect | 8 discovery rules evaluate the connected context and persist BlindSpot → Question → Risk subgraphs | Python rules + Relate persistence |
| 5. Prioritize | Questions are scored by the goals, requirements and decisions that depend on each BlindSpot | Python over graph data read from Relate |
| 6. Learn | Client answers are classified (open / clarified / blocked) and written back to the graph | Python classifier + Relate |

## Key features

- **Local AI context extraction** with any installed Ollama model, structured output and evidence validation.
- **Persistent knowledge graph per project.** One embedded Relate database file per engagement, kept across restarts.
- **Rule-based BlindSpot detection** across integration, privacy, AI safety, business value, architecture, data integration and AI quality.
- **Explainable next best question.** The score breakdown is visible, with the affected goals, requirements, decisions, systems, risks and evidence.
- **Continuous discovery.** Answers are sanitized, classified and persisted as `Answer` and `Evidence` nodes. Blockers activate risks.
- **Adaptive local intelligence.** Recommends an inference mode from available RAM. This is an estimate and advisory only.
- **Interactive web app.** An overview dashboard, a guided discovery pipeline, and a living Cytoscape knowledge graph with dependency-path highlighting. It also has BlindSpot, question, timeline, privacy and system views.
- **Deterministic demo seeding** so the graph can be explored without waiting for LLM inference.

## Who it is for

AI consultants, cloud and solution architects, solution and presales engineers, and technical consulting teams who run client discovery and handle confidential information.

## Why Relate is essential

Discovery is a **connected-context problem**. A BlindSpot matters because of what depends on it. The Salesforce API-access question matters because the *Integrate Salesforce* requirement and the *Salesforce* system depend on it, and both trace back to the project goal. BlindSpot persists exactly those relationships (`DEPENDS_ON`, `RESOLVED_BY`, `INTRODUCES`, `SUPPORTED_BY`, `HAS_ANSWER`) and ranks questions from them.

Relate gives each engagement an **embedded, file-based graph database with Cypher**. That means no server to install, no credentials, and no shared multi-tenant store: `data/projects/<project-id>/graph.rl` is the whole engagement, and it survives restarts.

What runs where, precisely: **Relate stores and serves the graph** (`MERGE`, `MATCH`, `SET`). **Python performs** rule matching, the dependency traversal and scoring over the graph data it reads back. See [docs/RELATE.md](docs/RELATE.md) for the queries, file layout and limitations.

## Architecture

```mermaid
flowchart LR
    subgraph Browser["Browser · React + Vite (127.0.0.1:5173)"]
        UI["Pages: Overview · Projects · Discovery · Graph ·<br/>BlindSpots · Questions · Timeline · Privacy · Settings"]
        CY["Cytoscape.js graph"]
    end

    subgraph API["FastAPI backend (127.0.0.1:8000)"]
        R["Routers<br/>projects · intelligence · graph · blindspots ·<br/>questions · discovery · privacy"]
        PS["PrivacyService<br/>regex masking"]
        ES["ExtractionService<br/>evidence validation"]
        GS["GraphService"]
        BE["BlindSpotEngine<br/>8 discovery rules"]
        QE["QuestionEngine<br/>graph-based ranking"]
        DE["DiscoveryEngine<br/>answer classification"]
        RS["RelateService<br/>connect per operation"]
    end

    OL["Ollama<br/>127.0.0.1:11434"]
    DB[("Relate embedded store<br/>data/projects/&lt;id&gt;/graph.rl")]

    UI -- "JSON over HTTP (Axios)" --> R
    R --> ES --> PS
    ES -- "/api/generate (structured JSON)" --> OL
    R --> GS --> PS
    R --> BE --> GS
    R --> QE --> GS
    R --> DE --> PS
    DE --> QE
    GS --> RS
    BE --> RS
    QE --> RS
    DE --> RS
    RS -- "Cypher" --> DB
```

Full details: [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md).

## Knowledge graph model

Every node and relationship below is created by the current implementation.

```mermaid
graph LR
    P((Project)) -->|"HAS_GOAL · HAS_REQUIREMENT · USES_SYSTEM ·<br/>HAS_CONSTRAINT · HAS_DECISION · HAS_STAKEHOLDER"| CE["Context entity<br/>Goal · Requirement · System ·<br/>Constraint · Decision · Stakeholder"]
    CE -->|SUPPORTED_BY| E["Evidence<br/>(verbatim quote)"]
    P -->|HAS_BLINDSPOT| B{{BlindSpot}}
    CE -.->|DEPENDS_ON| B
    B -->|SUPPORTED_BY| E
    B -->|RESOLVED_BY| Q[Question]
    B -->|INTRODUCES| RK[Risk]
    Q -->|HAS_ANSWER| A[Answer]
    A -->|SUPPORTED_BY| E2["Evidence<br/>(sanitized answer)"]
    B -->|SUPPORTED_BY| E2
```

Each Project relationship type goes to its matching label (`HAS_GOAL` → `Goal`, `USES_SYSTEM` → `System`, …).

A context entity gets a `DEPENDS_ON` edge to a BlindSpot when its title or description contains one of that rule's trigger phrases (for example, `salesforce` → *Salesforce API Access*).

## How questions are prioritized

For each **open** question, the engine collects the entities that depend on its BlindSpot. It reads incoming `DEPENDS_ON` edges and follows `DEPENDS_ON` / `REQUIRES` / `USES_SYSTEM` edges up to 3 hops, never through the Project hub. It counts the Goals, Requirements and Decisions it finds:

```
priority_score = 3 × severity + 2 × decisions + 1 × goals + 1 × requirements

severity: 3 = Critical, 2 = High, 1 = Medium (from the rule)
priority level: score ≥ 12 → Critical · score ≥ 7 → High · otherwise Medium
tie-break: higher score, then higher severity, then title, then id
```

Affected systems, risks and evidence are reported for context but are **not** part of the score. This is a transparent heuristic for ordering discovery work. It is **not** a validated risk-prediction model. In graphs built by the current pipeline, the dependencies that count are the direct `DEPENDS_ON` edges. The multi-hop traversal is implemented and unit-tested, but the builder does not yet create `REQUIRES` edges.

**Discovery completeness** = answered questions ÷ total questions. It measures how much of the discovery has been answered, not architectural readiness or project success.

## Continuous discovery

```mermaid
sequenceDiagram
    actor C as Consultant
    participant UI as Web app
    participant API as FastAPI
    participant DE as DiscoveryEngine
    participant DB as Relate graph

    C->>UI: Records the client's answer
    UI->>API: POST /api/discovery/projects/{id}/questions/{qid}/answer
    API->>DE: submit_answer(answer, outcome?)
    DE->>DE: Sanitize answer, then classify<br/>(uncertainty → open · blocker term → blocked · resolution term → clarified)
    DE->>DB: MERGE Answer + Evidence, link HAS_ANSWER / SUPPORTED_BY<br/>SET BlindSpot.status, answer_override=true · Question.status · Risk.status
    DE->>DB: Re-rank open questions
    API-->>UI: new_status, risk_status, completeness, next_best_question
    UI->>API: POST …/detect, GET graph · rank · history (refresh)
```

| Outcome | BlindSpot | Question | Risk | Meaning |
|---|---|---|---|---|
| `open` | open | open | potential | More information is required |
| `clarified` | clarified | answered | needs_review | The missing information has been clarified |
| `blocked` | blocked | answered | **active** | A confirmed obstacle remains: the question is answered, the risk is not |

The classifier is deterministic substring matching against each rule's terms. The consultant can instead choose the outcome manually (`outcome` field). Answer outcomes persist (`answer_override`) and take precedence when detection runs again.

## Local-first privacy

- **Local inference only.** The backend calls Ollama at `OLLAMA_BASE_URL`, which defaults to `http://127.0.0.1:11434`. `/api/intelligence/capabilities` reports `cloud_fallback_enabled: false`.
- **Masking before inference and before persistence**, for these categories: `PASSWORD`, `API_KEY`, `TOKEN`, `EMAIL`, `IP`, `CURP`, `RFC`, `PHONE`.
- **Per-project embedded storage** on the local disk. The raw conversation text is not persisted by the backend. The web app keeps it in memory only.
- **Not implemented:** encryption at rest, authentication or authorization. Masking is regex-based and will miss sensitive data that does not match a pattern (for example, person names). This is a **prototype** and makes no compliance claims.

Read [docs/PRIVACY.md](docs/PRIVACY.md) before using BlindSpot with real client material.

## Technology stack

| Layer | Technology |
|---|---|
| Graph storage | **Relate** `relate-db 1.6.0` (embedded, file-based, Cypher) |
| Local inference | **Ollama** (`/api/tags`, `/api/generate` with JSON-schema structured output) |
| Backend | Python 3.12, FastAPI, Pydantic v2, pydantic-settings, httpx, psutil, Uvicorn |
| Frontend | React 19, TypeScript (strict), Vite 8, Tailwind CSS 4, React Router 7, Axios, Cytoscape.js, Motion, Recharts, Lucide |
| Tests | pytest (backend), TypeScript build + oxlint (frontend) |

`backend/requirements.txt` pins the full development environment. The application code imports only fastapi, pydantic, pydantic-settings, httpx, psutil and relate, and runs on uvicorn. The other pinned packages (for example networkx, pymupdf, onnxruntime) are not imported by the current app.

## Repository structure

```
blindspot/
├── assets/                     # Logo, banner, local badges, screenshots/ (to be added)
├── backend/
│   ├── app/
│   │   ├── api/                # FastAPI routers
│   │   ├── engines/            # blindspot_engine, question_engine, discovery_engine
│   │   ├── intelligence/       # ollama_provider, system_detector
│   │   ├── knowledge/          # discovery_rules.py (8 rules)
│   │   ├── prompts/            # extraction system prompt
│   │   ├── schemas/            # Pydantic request/response models
│   │   ├── services/           # relate, graph, extraction, privacy, project services
│   │   ├── config.py           # settings (env-overridable)
│   │   └── main.py             # app, CORS, /health, /api/system/resources
│   ├── tests/                  # pytest suite (31 tests)
│   ├── test_*.py               # manual smoke scripts (Ollama / Relate); not part of pytest
│   └── requirements.txt
├── frontend/                   # React + Vite web app (see frontend/README.md)
├── docs/                       # ARCHITECTURE, RELATE, PRIVACY, DEMO, HACKATHON_SUBMISSION
├── examples/
│   ├── novaretail_discovery.txt   # synthetic conversation
│   ├── novaretail_context.json    # hand-authored synthetic extraction fixture
│   ├── novaretail_answers.json    # synthetic answers (blocked / clarified / open)
│   └── demo_graph.rl              # pre-built synthetic Relate store
├── scripts/
│   ├── seed_demo.py            # create a synthetic demo project (fixture or AI mode)
│   └── inspect_graph.py        # read-only graph inspection
└── data/projects/<id>/graph.rl # local project stores (git-ignored)
```

## Getting started

### Prerequisites

| Requirement | Tested with | Notes |
|---|---|---|
| Python | 3.12.10 | Use a virtual environment |
| Node.js | 24.15.0 (npm 11) | Vite 8 needs Node 20.19+ or 22.12+ |
| Ollama | with `qwen2.5:3b` installed | Only for AI extraction; the seeded demo works without it |
| OS | Windows 11 | macOS/Linux commands below are provided but were not tested |

### 1. Install Ollama and a model

Install Ollama from [ollama.com](https://ollama.com/download), then:

```bash
ollama pull qwen2.5:3b
ollama list            # confirm the model is installed
```

Any installed model can be chosen in the UI. `qwen2.5:3b` is the model the demo was verified with.

### 2. Backend

**Windows (PowerShell)**

```powershell
cd backend
py -3.12 -m venv .venv
.\.venv\Scripts\Activate.ps1
pip install -r requirements.txt
uvicorn app.main:app --host 127.0.0.1 --port 8000
```

**macOS / Linux** *(not tested)*

```bash
cd backend
python3.12 -m venv .venv
source .venv/bin/activate
pip install -r requirements.txt
uvicorn app.main:app --host 127.0.0.1 --port 8000
```

Check it: `http://127.0.0.1:8000/health` → `{"status":"ok","service":"blindspot-api"}`. Interactive API docs: `http://127.0.0.1:8000/docs`.

Optional settings (environment variables read by `app/config.py`): `OLLAMA_BASE_URL` (default `http://127.0.0.1:11434`), `OLLAMA_TIMEOUT` (300 s), `OLLAMA_CONTEXT_WINDOW` (4096), `OLLAMA_MAX_TOKENS` (2048), `MAX_INPUT_CHARS` (5000).

### 3. Frontend

```bash
cd frontend
npm install
npm run dev            # http://127.0.0.1:5173
```

The dev server must run on port **5173**: the backend's CORS policy allows only `http://localhost:5173` and `http://127.0.0.1:5173`. To use another API address, copy `frontend/.env.example` to `frontend/.env` and set `VITE_API_URL`.

> If a port is already in use, an earlier backend or Vite process is still running. Stop it, or reuse it.

## Demo: NovaRetail

The demo uses only synthetic data from `examples/`. There are two paths, documented step by step in **[docs/DEMO.md](docs/DEMO.md)**:

**A. Full AI workflow** (needs Ollama). Create a project in the web app → **Discovery Workspace** → *Load synthetic NovaRetail demo* → pick a model → **Analyze Discovery**. Then explore the graph, open *Salesforce API Access*, and answer *"Our current Salesforce plan does not include API access."* in **Question Intelligence**.

**B. Deterministic seeded demo** (no LLM, a few seconds). From the repository root:

```powershell
# Windows
backend\.venv\Scripts\python scripts\seed_demo.py --answers
```

```bash
# macOS / Linux
backend/.venv/bin/python scripts/seed_demo.py --answers
```

This creates a **new** project named *NovaRetail (synthetic demo)* from the hand-authored fixture. It builds the graph, detects 8 BlindSpots and applies four synthetic answers (one blocked, two clarified, one still open). It then prints the ranked questions, the project ID and the database path. Select the project in the web app to explore it.

Or load the committed pre-built store, `examples/demo_graph.rl`, without seeding anything:

```powershell
backend\.venv\Scripts\python scripts\seed_demo.py --import-store examples\demo_graph.rl   # Windows
```

```bash
backend/.venv/bin/python scripts/seed_demo.py --import-store examples/demo_graph.rl       # macOS / Linux
```

The deterministic fixture is **not LLM output**. It shows the graph, detection, ranking and answer workflow reproducibly. Path A is the real AI extraction.

## Inspecting the persistent graph

Each project is a single Relate file: **`data/projects/<project-id>/graph.rl`** (relative to the repository root, git-ignored).

```bash
python scripts/inspect_graph.py                       # list local project stores
python scripts/inspect_graph.py <project-id>          # labels, relationship types, BlindSpots, answers
python scripts/inspect_graph.py examples/demo_graph.rl
python scripts/inspect_graph.py <project-id> --query "MATCH (n)-[:DEPENDS_ON]->(b:BlindSpot) RETURN b.title AS blindspot, n.title AS depends"
```

Run these with the backend virtual environment's Python. The inspector opens stores with `relate.connect(path, read_only=True)`, so it never modifies them. In the web app, **Knowledge Graph** renders the same data from `GET /api/graph/projects/{id}`.

## API reference

Base URL `http://127.0.0.1:8000` · OpenAPI UI at `/docs`.

| Method | Path | Purpose |
|---|---|---|
| GET | `/health` | Liveness |
| GET | `/api/system/resources` | RAM and CPU snapshot |
| GET / POST | `/api/projects` | List / create projects (`name`, `industry`, `goal`) |
| GET | `/api/projects/{project_id}` | Get a project |
| GET | `/api/intelligence/capabilities` | RAM-based mode recommendation, Ollama availability, `cloud_fallback_enabled` |
| GET | `/api/intelligence/models` | Installed Ollama models |
| POST | `/api/intelligence/projects/{project_id}/extract` | Sanitize and run local structured extraction (`text` ≤ 5000 chars, `model`) |
| POST | `/api/graph/projects/{project_id}/build` | Merge an `ExtractedContext` into the Relate graph |
| GET | `/api/graph/projects/{project_id}` | All nodes and relationships |
| POST | `/api/blindspots/projects/{project_id}/detect` | Run discovery rules and persist BlindSpots, Questions and Risks |
| GET | `/api/questions/projects/{project_id}/rank` | Ranked open questions, completeness, next best question |
| POST | `/api/discovery/projects/{project_id}/questions/{question_id}/answer` | Record an answer (`answer`, optional `outcome`) |
| GET | `/api/discovery/projects/{project_id}/history` | Persisted answers, newest first |
| POST | `/api/privacy/sanitize` | Mask sensitive data in a text |
| GET | `/api/privacy/status` | Privacy posture reported by the service |

## Testing

```bash
cd backend
.venv/Scripts/python -m pytest tests -q      # Windows; use .venv/bin/python on macOS/Linux

cd ../frontend
npm run build                                # TypeScript (strict) + production build
npm run lint                                 # oxlint
```

**Verified results** (Windows 11, Python 3.12.10, Node 24.15.0, 2026-12-11):

| Check | Result |
|---|---|
| `pytest tests` | **31 passed** (blindspots 8, discovery 8, privacy 7, questions 8). `tests/test_extraction.py` is empty |
| `npm run build` | Succeeds. Single JS bundle ≈ 1.4 MB (≈ 437 KB gzip) |
| `npm run lint` | 0 errors, 14 warnings (oxlint React-hooks style rules) |
| `scripts/seed_demo.py --answers` | 49 nodes · 77 relationships · 8 BlindSpots (1 blocked, 2 clarified, 5 open) · 37.5% completeness |
| `scripts/seed_demo.py --verify-answers` | 4/4 synthetic answers match the expected outcome |
| End-to-end via API and web app with `qwen2.5:3b` | Extraction ≈ 8–11 s; Salesforce answer → `blocked`, risk `active` |

The extraction step was verified manually. The automated tests cover privacy masking, rules, detection, ranking and answer classification with mocked persistence. There are no automated tests for the LLM extraction or the frontend.

## Screenshots

> Screenshots are not committed yet. Add PNGs to `assets/screenshots/` with these names and uncomment the image lines.

| View | File |
|---|---|
| Intelligence Overview | `assets/screenshots/overview.png` |
| Discovery pipeline (completed) | `assets/screenshots/discovery-pipeline.png` |
| Knowledge graph: Salesforce BlindSpot dependency path | `assets/screenshots/graph-blindspot.png` |
| Question Intelligence: confirmed blocker | `assets/screenshots/question-blocked.png` |
| Discovery Timeline | `assets/screenshots/timeline.png` |

<!--
![Intelligence Overview](assets/screenshots/overview.png)
![Discovery pipeline](assets/screenshots/discovery-pipeline.png)
![Knowledge graph](assets/screenshots/graph-blindspot.png)
![Confirmed blocker](assets/screenshots/question-blocked.png)
![Discovery Timeline](assets/screenshots/timeline.png)
-->

## Known limitations

- **Heuristic ranking.** The score is a transparent weighting of graph dependencies, not a validated risk model.
- **Rule coverage.** 8 hand-written rules matched by substring triggers, in English. Answers are classified with fixed phrases, so paraphrases stay `open` unless the outcome is set manually.
- **Extraction quality depends on the local model.** Small models may miss items. Items without verbatim evidence are dropped by design.
- **Input limit.** 5000 characters per extraction request.
- **Security.** No authentication, authorization or encryption at rest. Project name, industry and goal are stored as entered (not masked). Regex masking is incomplete by nature. See [docs/PRIVACY.md](docs/PRIVACY.md).
- **Scale.** Ranking and detection load the whole project graph into Python. Each Relate operation opens a new connection under a process-wide lock. This suits single-user local use.
- **Store portability.** Entity, BlindSpot and Question IDs are hashes that include the project ID, so a `graph.rl` file must stay with its original project ID.
- **No delete or edit** of projects through the API.
- **Platform.** Developed and verified on Windows 11 only.

## Roadmap

- Edges between context entities (for example `Goal -REQUIRES-> Requirement`), so multi-hop impact counts in real graphs.
- Configurable and multilingual discovery rules. Optional LLM-assisted answer classification, with the consultant confirming the result.
- Document ingestion (PDF and transcripts), stakeholder-aware questions, exportable discovery reports.
- Encryption at rest and authentication for shared deployments.
- Automated tests for extraction (with a mocked model) and the web app.

## Hackathon and author

- **Hackathon:** Relate by Neo4j
- **Project:** BlindSpot · Private Discovery Intelligence
- **Author:** Sara Maza Hernández
- **License:** not yet selected.
