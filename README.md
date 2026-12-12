<p align="center">
  <img src="assets/blindspot-banner.svg" alt="BlindSpot — Private Discovery Intelligence. Discover what you don't know. Protect what you already know." width="100%">
</p>

<h3 align="center">The most expensive requirement is often the one nobody thought to ask about.</h3>

<p align="center">
  <img src="assets/badges/relate.svg" alt="Relate embedded graph">
  <img src="assets/badges/ollama.svg" alt="Ollama local inference">
  <img src="assets/badges/cloud.svg" alt="No cloud AI">
  <img src="assets/badges/python.svg" alt="Python 3.12">
  <img src="assets/badges/fastapi.svg" alt="FastAPI">
  <img src="assets/badges/react.svg" alt="React 19 and TypeScript">
  <img src="assets/badges/cytoscape.svg" alt="Cytoscape.js">
  <img src="assets/badges/tests.svg" alt="31 backend tests passed">
  <a href="LICENSE"><img src="assets/badges/license.svg" alt="License: MIT"></a>
</p>

<p align="center">
  <a href="#-product-demo"><b>Demo</b></a> ·
  <a href="#-product-tour"><b>Product tour</b></a> ·
  <a href="#-why-relate-is-essential"><b>Why Relate</b></a> ·
  <a href="#-quick-start"><b>Quick start</b></a> ·
  <a href="#-reproducible-demo"><b>Reproducible demo</b></a> ·
  <a href="docs/RELATE.md"><b>Relate deep dive</b></a> ·
  <a href="docs/PRIVACY.md"><b>Privacy</b></a>
</p>

---

**BlindSpot** is a local-first discovery intelligence platform for AI consultants, cloud architects, solution engineers and presales teams. It turns client conversations into a **persistent, connected knowledge graph** in **Relate**, detects **missing requirements and architectural risks**, and recommends the **next best discovery question**, with a score you can trace back to the graph.

Inference runs on your machine through **Ollama**. Each engagement is stored in its own embedded Relate database file. No cloud AI service is called.

<p align="center">
  <a href="assets/screenshots/04-knowledge-graph.png">
    <img src="assets/screenshots/04-knowledge-graph.png" alt="BlindSpot Living Knowledge Graph: 53 nodes and 80 relationships persisted locally in Relate, with entity filters and a critical Salesforce API Access BlindSpot" width="100%">
  </a>
  <br>
  <sub><b>Living Knowledge Graph.</b> Every goal, requirement, system, decision, piece of evidence and BlindSpot from a discovery session, persisted in the project's own Relate database.</sub>
</p>

## 🎬 Product demo

<p align="center">
  <a href="https://youtu.be/gKffOz2-vF0">
    <img src="assets/demo-video-thumbnail.svg" alt="Watch the BlindSpot product demo on YouTube" width="85%">
  </a>
  <br>
  <a href="https://youtu.be/gKffOz2-vF0"><b>▶ Watch the demo on YouTube</b></a>
</p>

To reproduce the same flow on your machine, follow the step-by-step [demo guide](docs/DEMO.md).

The video shows the core loop: a synthetic NovaRetail conversation → local AI extraction → Relate knowledge graph → BlindSpots → the next best question → the client answers *"Our current Salesforce plan does not include API access"* → a **confirmed blocker** and re-ranked priorities.

---

## Contents

- [The problem](#the-problem) · [The solution](#the-solution) · [Key features](#key-features) · [Who it is for](#who-it-is-for)
- [Product tour](#-product-tour)
- [Why Relate is essential](#-why-relate-is-essential) · [How it uses Relate](#how-it-uses-relate)
- [Architecture](#architecture) · [Knowledge graph model](#knowledge-graph-model)
- [How questions are prioritized](#how-questions-are-prioritized) · [Continuous discovery](#continuous-discovery)
- [Quick start](#-quick-start) · [Reproducible demo](#-reproducible-demo) · [Inspecting the persistent graph](#inspecting-the-persistent-graph)
- [API reference](#api-reference) · [Local-first privacy](#-local-first-privacy) · [Testing](#testing)
- [Technology stack](#technology-stack) · [Repository structure](#repository-structure)
- [Known limitations](#known-limitations) · [Roadmap](#roadmap) · [Author](#author) · [License](#license)

Deeper documentation: [Architecture](docs/ARCHITECTURE.md) · [Relate integration](docs/RELATE.md) · [Privacy](docs/PRIVACY.md) · [Demo guide](docs/DEMO.md) · [Hackathon submission](docs/HACKATHON_SUBMISSION.md)

---

## The problem

Discovery calls produce notes, not structure. A sentence like *"we need to integrate Salesforce"* hides questions that decide whether a project is feasible: *Does the Salesforce plan include API access? How will customer consent be collected on WhatsApp? When must the AI agent hand off to a human?*

- Requirements gaps surface late, after estimates, architecture and commitments are made.
- Discovery knowledge lives in scattered notes. Nothing links *"we chose WhatsApp"* to the privacy question it raises, or *"integrate Salesforce"* to the API-access risk it depends on.
- Consultants handle confidential client material and often cannot paste it into cloud AI tools.
- Checklists are flat. They do not say **which** open question matters most **for this project**.

## The solution

BlindSpot extracts goals, requirements, systems, constraints, decisions and stakeholders from a conversation using a **local LLM**. It connects them, with their verbatim evidence, in a **Relate graph** and runs **discovery rules over that connected context**. It then ranks open questions by how much of the project each one touches. When the client answers, the graph updates. A missing answer becomes either *clarified* or a **confirmed blocker**, and the priorities are recalculated.

| Step | What BlindSpot does | Where it happens |
|---|---|---|
| 1. Sanitize | Masks emails, phones, IPs, tokens, API keys, passwords and Mexican CURP/RFC identifiers with regex placeholders | Backend (Python) |
| 2. Extract | A local Ollama model returns structured JSON. Items whose evidence is not a verbatim quote of the sanitized text are discarded | Ollama + backend |
| 3. Connect | Entities and evidence are merged into the project's Relate graph | Relate (Cypher `MERGE`) |
| 4. Detect | 8 discovery rules evaluate the connected context and persist BlindSpot → Question → Risk subgraphs | Python rules + Relate persistence |
| 5. Prioritize | Questions are scored by the goals, requirements and decisions that depend on each BlindSpot | Python over graph data read from Relate |
| 6. Learn | Client answers are classified (open / clarified / blocked) and written back to the graph | Python classifier + Relate |

## Key features

| | |
|---|---|
| 🧠 **Local AI context extraction** | Any installed Ollama model, JSON-schema structured output and verbatim evidence validation |
| 🕸️ **Persistent knowledge graph per project** | One embedded Relate database file per engagement, kept across restarts |
| 🎯 **Rule-based BlindSpot detection** | Integration, privacy, AI safety, business value, architecture, data integration and AI quality |
| 📊 **Explainable next best question** | A visible score breakdown and every affected goal, requirement, decision, system, risk and piece of evidence |
| 🔁 **Continuous discovery** | Answers are sanitized, classified and persisted as `Answer` + `Evidence`. Blockers activate risks |
| ⚙️ **Adaptive local intelligence** | Recommends an inference mode from available RAM (an estimate, advisory only) |
| 🖥️ **Interactive web app** | Overview dashboard, live discovery pipeline, Cytoscape graph with dependency-path highlighting, BlindSpot, question, timeline, privacy and system views |
| 🧪 **Deterministic demo seeding** | Explore the full graph without waiting for LLM inference |

## Who it is for

AI consultants, cloud and solution architects, solution and presales engineers, and technical consulting teams who run client discovery and handle confidential information.

---

## 🧭 Product tour

> All screenshots are real captures of the running application on a local test project. Click any image to open it at full size.

### Intelligence Overview

<p align="center">
  <a href="assets/screenshots/01-overview.png"><img src="assets/screenshots/01-overview.png" alt="Intelligence Overview with knowledge graph preview, next best question, discovery completeness, entity distribution and unresolved BlindSpots by severity" width="100%"></a>
  <br><sub>Project intelligence at a glance: a live graph preview, the next best question with its score, discovery completeness (answered questions, not project readiness), entity distribution and unresolved BlindSpots by severity.</sub>
</p>

### Local AI discovery pipeline

<table>
  <tr>
    <td width="50%" valign="top">
      <a href="assets/screenshots/03-discovery-workspace.png"><img src="assets/screenshots/03-discovery-workspace.png" alt="Discovery Workspace with project context, client conversation and the five-stage discovery pipeline" width="100%"></a>
      <br><sub><b>Discovery Workspace.</b> Paste a client conversation (held in memory only) and run a five-stage pipeline that reports real backend states: sanitization, local extraction, graph construction, detection and prioritization.</sub>
    </td>
    <td width="50%" valign="top">
      <a href="assets/screenshots/03-discovery-workspace-inference.png"><img src="assets/screenshots/03-discovery-workspace-inference.png" alt="Local inference panel with installed Ollama model, available RAM and inference mode recommendation" width="100%"></a>
      <br><sub><b>Local inference.</b> Choose any installed Ollama model. BlindSpot shows available memory and an advisory inference mode, and warns when resources are low.</sub>
    </td>
  </tr>
</table>

### Interactive Knowledge Graph

<p align="center">
  <a href="assets/screenshots/04-knowledge-graph-expanded.png"><img src="assets/screenshots/04-knowledge-graph-expanded.png" alt="Expanded knowledge graph view with labeled entities, evidence nodes and the Salesforce API Access BlindSpot connected by dependency edges" width="100%"></a>
  <br><sub>Expanded graph view. Each entity type has its own color <i>and</i> shape. Red dashed <code>DEPENDS_ON</code> edges show what a BlindSpot puts at risk. Selecting a node opens its relationships; selecting a BlindSpot highlights its dependency path. Search, type filters, layouts and relationship labels are built in.</sub>
</p>

### BlindSpot detection and explainable prioritization

<table>
  <tr>
    <td width="50%" valign="top">
      <a href="assets/screenshots/05-blindspots.png"><img src="assets/screenshots/05-blindspots.png" alt="BlindSpots workspace showing the Salesforce API Access BlindSpot with recommended question, affected entities and supporting evidence" width="100%"></a>
      <br><sub><b>BlindSpots.</b> Open, clarified and blocked gaps, with the recommended question, affected entities and the verbatim evidence that triggered them.</sub>
    </td>
    <td width="50%" valign="top">
      <a href="assets/screenshots/06-question-intelligence.png"><img src="assets/screenshots/06-question-intelligence.png" alt="Question Intelligence showing the next best question, priority score 13 and its score breakdown" width="100%"></a>
      <br><sub><b>Question Intelligence.</b> The next best question, with a transparent score (<code>3×severity + 2×decisions + goals + requirements</code>), why it matters, and a form to record the client's answer.</sub>
    </td>
  </tr>
</table>

### Continuous discovery, privacy and system

<table>
  <tr>
    <td width="33%" valign="top">
      <a href="assets/screenshots/07-discovery-timeline.png"><img src="assets/screenshots/07-discovery-timeline.png" alt="Discovery Timeline before any answers are recorded" width="100%"></a>
      <br><sub><b>Discovery Timeline</b> (shown before any answers). Every client answer is listed with its outcome: clarified, confirmed blocker or unresolved.</sub>
    </td>
    <td width="33%" valign="top">
      <a href="assets/screenshots/08-privacy-center.png"><img src="assets/screenshots/08-privacy-center.png" alt="Privacy Center showing local inference, embedded graph database, masking, no external APIs and encryption at rest not implemented" width="100%"></a>
      <br><sub><b>Privacy Center.</b> The posture reported by the backend, including what is <i>not</i> implemented (encryption at rest, authentication).</sub>
    </td>
    <td width="33%" valign="top">
      <a href="assets/screenshots/09-settings.png"><img src="assets/screenshots/09-settings.png" alt="Settings showing backend connection, Ollama availability, cloud fallback disabled, hardware and installed models" width="100%"></a>
      <br><sub><b>Settings.</b> Live backend, Ollama, hardware and installed-model information, with cloud fallback disabled.</sub>
    </td>
  </tr>
</table>

---

## 🔗 Why Relate is essential

Discovery is a **connected-context problem**. A BlindSpot matters because of what depends on it. The Salesforce API-access question matters because the *Integrate Salesforce* requirement and the *Salesforce* system depend on it, and both trace back to the project goal. BlindSpot persists exactly those relationships (`DEPENDS_ON`, `RESOLVED_BY`, `INTRODUCES`, `SUPPORTED_BY`, `HAS_ANSWER`) and ranks questions from them.

Relate gives each engagement an **embedded, file-based graph database with Cypher**. That means no server to install, no credentials, and no shared multi-tenant store: `data/projects/<project-id>/graph.rl` is the whole engagement, and it survives restarts.

What runs where, precisely: **Relate stores and serves the graph** (`MERGE`, `MATCH`, `SET`). **Python performs** rule matching, the dependency traversal and scoring over the graph data it reads back. See **[docs/RELATE.md](docs/RELATE.md)** for the queries, file layout and limitations.

## How it uses Relate

BlindSpot uses Relate in single-file mode to maintain
an independent, persistent knowledge graph for each
discovery project.

### Storage mode

Single file (persistent storage).

### Persistent store

`data/projects/<project_id>/graph.rl`

### Why single-file mode?

This mode provides:

- Project-level data isolation.
- Persistent knowledge graphs across sessions.
- Simplified portability.
- Independent discovery analysis.
- Incremental graph updates.

Relate enables BlindSpot to preserve discovery context
and maintain relationships between business objectives,
requirements, stakeholders, systems, risks, and
dependencies.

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

Each Project relationship type goes to its matching label (`HAS_GOAL` → `Goal`, `USES_SYSTEM` → `System`, …). A context entity gets a `DEPENDS_ON` edge to a BlindSpot when its title or description contains one of that rule's trigger phrases (for example, `salesforce` → *Salesforce API Access*).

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

---

## 🚀 Quick start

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

## 🧪 Reproducible demo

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

## 🔒 Local-first privacy

- **Local inference only.** The backend calls Ollama at `OLLAMA_BASE_URL`, which defaults to `http://127.0.0.1:11434`. `/api/intelligence/capabilities` reports `cloud_fallback_enabled: false`.
- **Masking before inference and before persistence**, for these categories: `PASSWORD`, `API_KEY`, `TOKEN`, `EMAIL`, `IP`, `CURP`, `RFC`, `PHONE`.
- **Per-project embedded storage** on the local disk. The raw conversation text is not persisted by the backend. The web app keeps it in memory only.
- **Not implemented:** encryption at rest, authentication or authorization. Masking is regex-based and will miss sensitive data that does not match a pattern (for example, person names). This is a **prototype** and makes no compliance claims.

Read [docs/PRIVACY.md](docs/PRIVACY.md) before using BlindSpot with real client material.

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
├── assets/
│   ├── blindspot-banner.svg, blindspot-logo.svg, demo-video-thumbnail.svg
│   ├── badges/                 # local SVG badges (no external image services)
│   └── screenshots/            # 01-overview … 09-settings (real application captures)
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
├── data/projects/<id>/graph.rl # local project stores (git-ignored)
└── LICENSE                     # MIT
```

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

## Author

<table>
  <tr>
    <td><img src="assets/blindspot-logo.svg" alt="BlindSpot logo" width="72"></td>
    <td>
      <b>Sara Maza Hernández</b><br>
      Creator of BlindSpot · Private Discovery Intelligence<br>
      Built for the <b>Relate by Neo4j hackathon</b>, 2026
    </td>
  </tr>
</table>

## License

BlindSpot is released under the [MIT License](LICENSE). © 2026 Sara Maza Hernández.

Third-party dependencies (Python packages in `backend/requirements.txt` and npm packages in `frontend/package.json`) remain under their own licenses.
